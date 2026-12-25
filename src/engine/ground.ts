// Makes ground tiles look less like tiles, with Perlin noise. Patches fade into a background colour, and one kind of
// ground, such as grass, grows into another, such as cobbles. Nothing drawn changes its shape or size.
// Works on tiles with the Tiled property `ground`.
import { Color, DataTexture, LinearFilter, type Texture } from 'three'
import { float, floor, mix, mx_noise_float, positionWorld, smoothstep, step, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Sprite2DMaterial } from 'three-flatland'
import type { GroundDef } from './content'

/** A rectangle of tiles that repeats without a seam, in texels from the top left of the tileset. */
export interface Block { x: number; y: number; w: number; h: number }
/** What grows into a ground: its own block, of the same size, and how much of it is near, from `spread`. */
export interface Growth { block: Block; near: Texture; world: { w: number; h: number } }

type Base = { color: Node<'vec4'>; uv: Node<'vec2'> }

/** How much of what grows is near each cell of the map, 0 to 1. `has` counts rows from the top, as Tiled does. */
export function spread(w: number, h: number, has: (x: number, y: number) => boolean): Texture {
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (has(Math.min(w - 1, Math.max(0, x + a)), Math.min(h - 1, Math.max(0, y + b)))) sum++
    data.fill(Math.round((sum / 9) * 255), ((h - 1 - y) * w + x) * 4, ((h - 1 - y) * w + x) * 4 + 4)
  }
  const t = new DataTexture(data, w, h)
  t.minFilter = t.magFilter = LinearFilter // the shader reads it smoothly from cell to cell
  t.needsUpdate = true
  return t
}

/** Call before the material is first drawn. */
export function blend(material: Sprite2DMaterial, tiles: Texture, size: { w: number; h: number }, block: Block, { color, amount }: GroundDef, growth?: Growth): void {
  // three-flatland has no public hook ahead of its lighting; this is the method its own materials override.
  const own = material as unknown as { _buildBaseColor(): Base; _rebuildColorNode(): void }
  const plain = own._buildBaseColor.bind(material), c = new Color(color)
  own._buildBaseColor = () => {
    const base = plain(), atlas = vec2(size.w, size.h), texel = floor(base.uv.mul(atlas))
    const corner = (b: Block) => vec2(b.x, size.h - b.y - b.h)
    const within = (b: Block) => { const at = texel.sub(corner(b)); return step(0, at.x).mul(step(0, at.y)).mul(step(at.x, b.w - 1)).mul(step(at.y, b.h - 1)) }
    const at = floor(positionWorld.xy).add(0.5) // whole pixels, or the pixel art would shimmer
    const noise = (scale: number, shift = 0) => mx_noise_float(at.div(scale).add(shift))

    let uv = base.uv, stone: Node<'float'> = within(block)
    if (growth) {
      // Both blocks repeat in step, so the same spot of either is a fixed distance away in the tileset.
      const grown = within(growth.block), either = stone.add(grown)
      const local = texel.sub(mix(corner(block), corner(growth.block), grown)).add(0.5)
      const bare = local.add(corner(block)).div(atlas), covered = local.add(corner(growth.block)).div(atlas)
      const near = texture(growth.near, at.div(vec2(growth.world.w, growth.world.h))).r
      const reach = near.mul(1.3).add(noise(96, 11.3).mul(0.75)).add(noise(27, 5.1).mul(0.4)).add(noise(6, 71.9).mul(0.25))
      // The joints between stones, which are drawn dark, fill first; the tops of the stones go under last.
      const top = smoothstep(0.02, 0.12, texture(tiles, bare).g)
      const hidden = step(top.mul(0.45).add(0.16), reach)
      uv = mix(base.uv, mix(bare, covered, hidden), either).toVar()
      stone = either.mul(hidden.oneMinus())
    }
    const drawn = growth ? texture(tiles, uv).rgb : base.color.rgb
    const cover = smoothstep(-0.35, 0.5, noise(170).add(noise(52, 37.7).mul(0.5))).mul(float(amount)).mul(stone)
    // toVar() settles things here. Otherwise they would first be worked out inside the loop over lights, and be
    // missing wherever no light reaches.
    return { color: vec4(mix(drawn, vec3(c.r, c.g, c.b), cover), base.color.a).toVar(), uv } as Base
  }
  own._rebuildColorNode()
  material.needsUpdate = true
}
