// Hides the repeat in a block of ground tiles: Perlin noise bends the stones out of shape, so that no
// two patches match, and tints them. Works on tiles with the Tiled property `vary`.
import type { Texture } from 'three'
import { float, floor, mix, mod, mx_noise_vec3, positionWorld, step, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Sprite2DMaterial } from 'three-flatland'

/** A rectangle of tiles that repeats without a seam, in texels from the top left of the tileset. */
export interface Block { x: number; y: number; w: number; h: number }

type Base = { color: Node<'vec4'>; uv: Node<'vec2'> }

/** Call before the material is first drawn. Colour and normal map bend together, so the light stays right. */
export function vary(material: Sprite2DMaterial, tiles: Texture, size: { w: number; h: number }, block: Block): void {
  // three-flatland has no public hook ahead of its lighting; this is the method its own materials override.
  const own = material as unknown as { _buildBaseColor(): Base; _rebuildColorNode(): void }
  const plain = own._buildBaseColor.bind(material)
  own._buildBaseColor = () => {
    const base = plain()
    const atlas = vec2(size.w, size.h), corner = vec2(block.x, size.h - block.y - block.h), extent = vec2(block.w, block.h)
    const texel = floor(base.uv.mul(atlas)), local = texel.sub(corner)
    const inside = step(0, local.x).mul(step(0, local.y)).mul(step(local.x, block.w - 1)).mul(step(local.y, block.h - 1))

    // Whole pixels throughout, or the pixel art would shimmer.
    const at = floor(positionWorld.xy).add(0.5)
    const broad = mx_noise_vec3(at.div(310)), fine = mx_noise_vec3(at.div(64).add(37.7))
    const bend = floor(broad.xy.mul(34).add(fine.xy.mul(7)).add(0.5))
    const uv = mix(base.uv, mod(local.add(bend), extent).add(corner).add(0.5).div(atlas), inside).toVar()

    // Patches worn pale or damp and dark, and stones that lean warm or cold.
    const shade = float(1).add(broad.z.mul(0.42)).add(fine.z.mul(0.3))
    const lean = fine.x.add(broad.y).mul(0.16)
    const tint = mix(vec3(1), vec3(lean.add(1), 1, lean.oneMinus()).mul(shade.clamp(0.5, 1.5)), inside)
    // toVar() settles both here. Otherwise they would first be worked out inside the loop over lights, and be
    // missing wherever no light reaches.
    return { color: vec4(texture(tiles, uv).rgb.mul(tint), base.color.a).toVar(), uv } as Base
  }
  own._rebuildColorNode()
  material.needsUpdate = true
}
