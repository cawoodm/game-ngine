// Sunlight through leaves: moving shade, slanting beams and drifting pollen.
import { Vector2 } from 'three'
import { float, floor, fract, hash, length, mix, mx_noise_float, positionWorld, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { cover, veil, type Point, type Weather } from './weather'

/** World pixels to each speck of pollen. */
const CELL = 72

export class Sunshine implements Weather {
  private readonly time = uniform(0)
  private readonly motes = uniform(1)
  private readonly corner = uniform(new Vector2())
  private readonly view = uniform(new Vector2(1, 1))
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')
  readonly mesh = veil(this.air())

  private air() {
    const at = floor(positionWorld.xy) // whole world pixels, as for the rain
    const wind = vec2(this.time.mul(0.045), this.time.mul(-0.03))
    const leaves = mx_noise_float(at.div(84).add(wind)).add(mx_noise_float(at.div(27).sub(wind.mul(2.2))).mul(0.55))
    const sunny = smoothstep(-0.28, 0.22, leaves)

    // Beams lean the way the shadows fall, and fade towards the bottom of the screen.
    const lane = at.x.sub(at.y.mul(0.55)), height = at.y.sub(this.corner.y).div(this.view.y).clamp(0, 1)
    const beam = smoothstep(0.12, 0.62, mx_noise_float(vec2(lane.div(46), this.time.mul(0.05)))).mul(height.mul(0.75).add(0.25))

    // One speck in each cell, wandering about its middle.
    const cell = floor(at.div(CELL)), luck = hash(cell.x.add(500).add(cell.y.add(500).mul(1013)))
    const turn = this.time.mul(luck.mul(0.35).add(0.2)).add(luck.mul(40))
    const spot = floor(vec2(turn.sin().mul(0.32), turn.mul(1.3).cos().mul(0.32)).add(0.5).mul(CELL))
    const speck = float(1).sub(smoothstep(0.6, 1.6, length(floor(fract(at.div(CELL)).mul(CELL)).sub(spot)))).mul(sunny).mul(this.motes)

    const shine = vec3(1, 0.86, 0.5).mul(beam.mul(0.07).add(speck.mul(0.45)))
    return vec4(shine.add(vec3(0, 0.004, 0.012).mul(sunny.oneMinus())), mix(float(0.62), float(1), sunny))
  }

  update(dt: number, corner: Point, view: Point): void {
    const still = this.still.matches
    if (!still) this.time.value = (this.time.value + dt) % 3600
    this.motes.value = still ? 0 : 1
    this.corner.value.set(...corner); this.view.value.set(...view)
    cover(this.mesh, corner, view)
  }
}
