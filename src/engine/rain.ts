// Rain, drawn by the final screen pass, so it costs no draw call of its own.
import { float, floor, fract, hash, length, mod, step, vec2, vec3, vec4 } from 'three/tsl'
import { createPassEffect } from 'three-flatland'

/** Layers of drops: [column width, distance between drops in a column, slowest, fastest], in world pixels. */
const LAYERS = [[8, 480, 1050, 1450], [6, 640, 780, 1000]] as const
const STREAK = 17
const SLANT = 0.08

const RainPass = createPassEffect({
  name: 'rain',
  schema: { time: 0, amount: 1, corner: [0, 0], view: [1, 1], lantern: [0, 0] },
  pass: ({ uniforms: u }) => (scene, uv) => {
    // Whole world pixels, so that drops match the art, stay put in the world and pass by as the player runs.
    // The pass counts v from the top; the world counts y from the bottom.
    const at = floor(u.corner.add(vec2(uv.x, uv.y.oneMinus()).mul(u.view)))
    const across = floor(at.x.sub(at.y.mul(SLANT))).add(1000) // positive everywhere, as hash() needs
    let wet = float(0)
    LAYERS.forEach(([width, gap, slow, fast], i) => {
      const column = floor(across.div(width)), luck = hash(column.add(i * 5000))
      const fall = at.y.add(u.time.mul(luck.mul(fast - slow).add(slow))).div(gap).add(luck.mul(17))
      const spot = floor(hash(column.mul(131).add(floor(fall)).add(i * 7000)).mul(width)) // each drop picks its own pixel column
      const up = fract(fall).mul(gap) // height above the head of the drop
      const here = step(mod(across, width).sub(spot).abs(), 0.5).mul(step(up, STREAK))
      wet = wet.add(here.mul(up.div(STREAK).oneMinus().mul(0.7).add(0.3))) as typeof wet
    })
    // Moonlight everywhere, the lantern close by, and whatever light already falls on the scene behind.
    const near = length(at.sub(u.lantern)).div(176).oneMinus().clamp(0, 1)
    const glow = vec3(0.01, 0.014, 0.027).add(vec3(1, 0.67, 0.35).mul(near.pow(1.5).mul(0.24))).add(scene.rgb)
    return vec4(scene.rgb.add(glow.mul(wet).mul(u.amount)), scene.a)
  },
})

type Point = [number, number]

export class Rain {
  readonly pass = new RainPass()
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')

  update(dt: number, corner: Point, view: Point, lantern: Point): void {
    const p = this.pass
    p.time = (p.time + dt) % 600 // kept small, or the shader's floats get too coarse
    p.amount = this.still.matches ? 0 : 1
    p.corner = corner; p.view = view; p.lantern = lantern
  }
}
