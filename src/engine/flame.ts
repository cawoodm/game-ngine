// Makes flames unsteady, in the shader that lights the scene: each light brightens, dims and sways, and its shadows
// sway with it.
import { sin, uniform, vec2, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Light2D, LightEffect } from 'three-flatland'

/** World pixels a flame moves from side to side, at a flicker of 1. */
const SWAY = 9

type Row = Node<'vec4'>
interface Store { readLightData(index: Node<'float'>): { row0: Row; row1: Row; row2: Row; row3: Row } }

/** Seconds, for every flame. */
export const flameTime = uniform(0)

/** Point lights leave the two numbers for a spotlight's cone unused, so they carry the flame to the shader. */
export function kindle(light: Light2D, flicker: number, phase: number): void { light.penumbra = flicker; light.angle = phase }

/** Call before the lighting is given to the scene. */
export function flicker(lighting: LightEffect): void {
  // Every light the shader uses is read through the store, so that is the place to change them.
  const own = lighting as unknown as { _buildLightFn(store: Store, ...rest: unknown[]): unknown }
  const plain = own._buildLightFn.bind(lighting)
  own._buildLightFn = (store, ...rest) => {
    const unsteady = Object.create(store) as Store
    unsteady.readLightData = (index) => {
      const { row0, row1, row2, row3 } = store.readLightData(index)
      const amount = row3.r.lessThan(0.5).select(row2.a, 0), t = flameTime.add(row2.b)
      // Waves whose lengths share no common beat never seem to repeat. The slow one makes calm and gusty spells.
      const gust = sin(t.mul(0.7)).mul(0.3).add(0.7)
      const flame = sin(t.mul(6.1)).mul(0.4).add(sin(t.mul(10.7).add(sin(t.mul(2.3)).mul(2))).mul(0.35)).add(sin(t.mul(17.9)).mul(0.25)).mul(gust)
      const sway = vec2(sin(t.mul(3.7)).add(sin(t.mul(8.3)).mul(0.5)), sin(t.mul(5.3))).mul(amount.mul(SWAY))
      return {
        row0: vec4(row0.xy.add(sway), row0.zw),
        row1: vec4(row1.r, row1.g.mul(flame.mul(amount).add(1)), row1.b, row1.a),
        row2, row3,
      }
    }
    return plain(unsteady, ...rest)
  }
}
