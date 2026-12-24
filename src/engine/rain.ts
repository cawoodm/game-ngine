// Rain: streaks that fall in the world, not on the screen.
import { Vector2 } from 'three'
import { float, floor, fract, hash, length, mod, positionWorld, step, uniform, vec3, vec4 } from 'three/tsl'
import { cover, veil, type Point, type Weather } from './weather'

/** Layers of drops: [column width, distance between drops in a column, slowest, fastest], in world pixels. */
const LAYERS = [[8, 480, 1050, 1450], [6, 640, 780, 1000]] as const
const STREAK = 17
const SLANT = 0.08

export class Rain implements Weather {
  private readonly time = uniform(0)
  private readonly lantern = uniform(new Vector2())
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')
  readonly mesh = veil(this.air())

  private air() {
    // Whole world pixels, so that drops match the art, stay put in the world and pass by as the player walks.
    const at = floor(positionWorld.xy)
    const across = floor(at.x.sub(at.y.mul(SLANT))).add(1000) // positive everywhere, as hash() needs
    let wet = float(0)
    LAYERS.forEach(([width, gap, slow, fast], i) => {
      const column = floor(across.div(width)), luck = hash(column.add(i * 5000))
      const fall = at.y.add(this.time.mul(luck.mul(fast - slow).add(slow))).div(gap).add(luck.mul(17))
      const spot = floor(hash(column.mul(131).add(floor(fall)).add(i * 7000)).mul(width)) // each drop picks its own pixel column
      const up = fract(fall).mul(gap) // height above the head of the drop
      const here = step(mod(across, width).sub(spot).abs(), 0.5).mul(step(up, STREAK))
      wet = wet.add(here.mul(up.div(STREAK).oneMinus().mul(0.7).add(0.3))) as typeof wet
    })
    // Moonlight everywhere, and the lantern close by.
    const near = length(at.sub(this.lantern)).div(176).oneMinus().clamp(0, 1)
    const glow = vec3(0.03, 0.037, 0.055).add(vec3(1, 0.67, 0.35).mul(near.mul(near).mul(0.3)))
    return vec4(glow.mul(wet), 1)
  }

  update(dt: number, corner: Point, view: Point, focus: Point): void {
    this.mesh.visible = !this.still.matches
    this.time.value = (this.time.value + dt) % 600 // kept small, or the shader's floats get too coarse
    this.lantern.value.set(...focus)
    cover(this.mesh, corner, view)
  }
}
