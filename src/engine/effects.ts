// Looks laid over the finished picture, chosen in the settings. This is the only thing drawn in a second pass: with no
// look chosen the scene goes straight to the screen, and nothing here runs.
import { Color, Vector2 } from 'three'
import { cos, dot, float, floor, fract, hash, mix, mod, pow, sin, step, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { createPassEffect } from 'three-flatland'
import type { Node } from 'three/webgpu'
import type { Look } from './content'

type Picture = Node<'vec4'> & { sample(uv: Node<'vec2'>): Node<'vec4'> }

/** What every look may use. `view` is what the screen shows, in world pixels. */
export const lens = { time: uniform(0), view: uniform(new Vector2(1, 1)) }

const luminance = (c: Node<'vec3'>) => dot(c, vec3(0.2126, 0.7152, 0.0722))
/** Darker towards the corners: 1 in the middle. */
const vignette = (uv: Node<'vec2'>, amount: number) => { const p = uv.sub(0.5); return float(1).sub(dot(p, p).mul(amount)).clamp(0, 1) }

/** How far the glass of the tube bulges, across and up. */
const BULGE = [0.022, 0.03] as const
/** World pixels to each line of the tube, which gives a phone about as many lines as an old television. */
const LINE = 3

const crt = (scene: Picture, uv: Node<'vec2'>) => {
  const p = uv.mul(2).sub(1), at = p.mul(p.yx.mul(p.yx).mul(vec2(...BULGE)).add(1)).mul(0.5).add(0.5)
  const glass = step(0, at.x).mul(step(0, at.y)).mul(step(at.x, 1)).mul(step(at.y, 1))
  const px = vec2(1).div(lens.view), slip = vec2(px.x.mul(0.6), 0)
  // The three colours do not quite meet, and bright things glow into their surroundings.
  const sharp = vec3(scene.sample(at.sub(slip)).r, scene.sample(at).g, scene.sample(at.add(slip)).b)
  const around = [[2, 0], [-2, 0], [0, 2], [0, -2]].reduce<Node<'vec3'>>((s, [x, y]) => s.add(scene.sample(at.add(px.mul(vec2(x!, y!)))).rgb), vec3(0)).mul(0.25)
  const light = sharp.add(around.mul(0.35))
  const line = cos(at.y.mul(lens.view.y).div(LINE).mul(Math.PI * 2)).mul(0.5).add(0.5)
  const stripe = mod(floor(at.x.mul(lens.view.x)), 3)
  const mask = vec3(step(stripe, 0.5), step(0.5, stripe).mul(step(stripe, 1.5)), step(1.5, stripe)).mul(0.32).add(0.84)
  const hum = sin(at.y.mul(5).add(lens.time.mul(1.3))).mul(0.03).add(1)
  return vec4(light.mul(mix(float(0.42), float(1.3), line)).mul(mask).mul(hum).mul(vignette(at, 0.9)).mul(glass), 1)
}

const film = (scene: Picture, uv: Node<'vec2'>) => {
  const frame = floor(lens.time.mul(16)), chance = (n: number) => hash(frame.add(n))
  const at = uv.add(vec2(chance(100).sub(0.5), chance(900).sub(0.5)).mul(vec2(0.8, 1.6)).div(lens.view)) // it never sits quite still in the gate
  const spot = floor(uv.mul(lens.view))
  const grain = hash(spot.x.add(spot.y.mul(1277)).add(frame.mod(64).mul(7919))).sub(0.5)
  const grey = pow(luminance(scene.sample(at).rgb).mul(1.5), 0.9).toVar()
  // Now and then a scratch runs down the picture for a frame or two.
  const scratch = step(uv.x.sub(hash(floor(lens.time.mul(7)).add(400))).abs().mul(lens.view.x), 0.5).mul(step(0.72, hash(floor(lens.time.mul(7)).add(1700))))
  const tone = grey.mul(grain.mul(0.55).add(1)).add(grain.mul(0.012)).add(scratch.mul(0.05)).mul(chance(3000).mul(0.1).add(0.95)).mul(vignette(uv, 1.5))
  return vec4(vec3(1.06, 0.98, 0.82).mul(tone.max(0)), 1)
}

/** World pixels to each square of the little screen. */
const SQUARE = 2
const GREENS = ['#0f2a1c', '#2f5d3a', '#7fa23c', '#c9dc78'].map((c) => { const { r, g, b } = new Color(c); return vec3(r, g, b) })

const handheld = (scene: Picture, uv: Node<'vec2'>) => {
  const squares = lens.view.div(SQUARE), cell = floor(uv.mul(squares)), at = cell.add(0.5).div(squares)
  // Four greens, and a regular pattern of dots for whatever falls between them.
  const dots = (a: Node<'vec2'>) => { const f = floor(a); return fract(f.x.div(2).add(f.y.mul(f.y).mul(0.75))) }
  const dither = dots(cell.mul(0.5)).mul(0.25).add(dots(cell))
  // Bright enough to tell a dark street from its walls, as the scenes run from lantern light to noon.
  const shade = floor(pow(luminance(scene.sample(at).rgb), 0.3).mul(4.5).add(dither.sub(0.5).mul(0.6))).clamp(0, 3)
  const [a, b, c, d] = GREENS
  const colour = mix(mix(a!, b!, step(0.5, shade)), mix(c!, d!, step(2.5, shade)), step(1.5, shade))
  const edge = fract(uv.mul(squares)), gap = step(edge.x, 0.2).max(step(edge.y, 0.2))
  return vec4(mix(colour, a!, gap.mul(0.12)), 1)
}

const passOf = (name: string, draw: (scene: Picture, uv: Node<'vec2'>) => Node<'vec4'>) =>
  createPassEffect({ name, schema: {}, pass: () => (scene, uv) => draw(scene as unknown as Picture, uv as Node<'vec2'>) })
const LOOKS = { crt: passOf('crt', crt), film: passOf('film', film), handheld: passOf('handheld', handheld) }

/** A pass belongs to one scene, so each scene asks for its own. */
export const lookPass = (look: Look) => (look === 'none' ? undefined : new LOOKS[look]())

/** Where in the scene a point on the screen looks, both from 0 to 1: the tube bends the picture, and taps must follow. */
export function through(look: Look, x: number, y: number): [number, number] {
  if (look !== 'crt') return [x, y]
  const a = x * 2 - 1, b = y * 2 - 1
  return [(a * (1 + b * b * BULGE[0]) + 1) / 2, (b * (1 + a * a * BULGE[1]) + 1) / 2]
}
