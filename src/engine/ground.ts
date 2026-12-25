// Hides the repeat in a block of ground tiles: broad patches of Perlin noise fade it into one background colour.
// Only the colour changes; the shape and size of what is drawn stay as they are. Works on tiles with the
// Tiled property `ground`.
import { Color } from 'three'
import { float, floor, mix, mx_noise_float, positionWorld, smoothstep, step, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Sprite2DMaterial } from 'three-flatland'
import type { GroundDef } from './content'

/** A rectangle of tiles that repeats without a seam, in texels from the top left of the tileset. */
export interface Block { x: number; y: number; w: number; h: number }

type Base = { color: Node<'vec4'>; uv: Node<'vec2'> }

/** Call before the material is first drawn. */
export function blend(material: Sprite2DMaterial, size: { w: number; h: number }, block: Block, { color, amount }: GroundDef): void {
  // three-flatland has no public hook ahead of its lighting; this is the method its own materials override.
  const own = material as unknown as { _buildBaseColor(): Base; _rebuildColorNode(): void }
  const plain = own._buildBaseColor.bind(material), c = new Color(color)
  own._buildBaseColor = () => {
    const base = plain()
    const local = floor(base.uv.mul(vec2(size.w, size.h))).sub(vec2(block.x, size.h - block.y - block.h))
    const inside = step(0, local.x).mul(step(0, local.y)).mul(step(local.x, block.w - 1)).mul(step(local.y, block.h - 1))

    const at = floor(positionWorld.xy).add(0.5) // whole pixels, or the pixel art would shimmer
    const noise = mx_noise_float(at.div(170)).add(mx_noise_float(at.div(52).add(37.7)).mul(0.5))
    const cover = smoothstep(-0.35, 0.5, noise).mul(float(amount)).mul(inside)
    // toVar() settles it here. Otherwise it would first be worked out inside the loop over lights, and be
    // missing wherever no light reaches.
    return { color: vec4(mix(base.color.rgb, vec3(c.r, c.g, c.b), cover), base.color.a).toVar(), uv: base.uv } as Base
  }
  own._rebuildColorNode()
  material.needsUpdate = true
}
