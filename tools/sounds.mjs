// npm run sounds — synthesises every generated sound into content/.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { rng } from './paint.mjs'

const RATE = 22050, TAU = Math.PI * 2
const R = rng(41)
const noise = () => R() * 2 - 1
const make = (seconds, fn = () => 0) => Float64Array.from({ length: Math.round(seconds * RATE) }, (_, i) => fn(i / RATE, i))

/** Two-pole resonant filter; kind is 'low' or 'band'. Run twice round for loops so the ends meet. */
function filter(a, kind, freq, q = 0.7, loop = false) {
  const w = (TAU * freq) / RATE, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al
  const [b0, b1, b2] = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [al, 0, -al]
  const out = new Float64Array(a.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < a.length; i++) {
    const y = (b0 * a[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0
    x2 = x1; x1 = a[i]; y2 = y1; y1 = y; out[i] = y
  }
  return out
}
/** Add b into a at a time, wrapping round the end so loops stay seamless. */
function add(a, b, at = 0, gain = 1, wrap = false) {
  const o = Math.round(at * RATE)
  for (let i = 0; i < b.length; i++) { const k = wrap ? (o + i) % a.length : o + i; if (k < a.length) a[k] += b[i] * gain }
  return a
}
const hit = (seconds, freq, q, decay, kind = 'band') => filter(make(seconds, (t) => noise() * Math.exp(-t / decay)), kind, freq, q)
/** Struck metal or glass: partials are [ratio, level, seconds to fade]. */
const ring = (seconds, f, partials) => make(seconds, (t) => partials.reduce((s, [r, l, d]) => s + Math.sin(TAU * f * r * t) * l * Math.exp(-t / d), 0) * Math.min(1, t / 0.002))
const drop = (f, len = 0.09) => make(len, (t) => Math.sin(TAU * (f * t + f * 2.2 * t * t)) * Math.exp(-t / (len / 4)) * Math.min(1, t / 0.003))

function save(name, a, peak, loop = false, RATE = 22050) {
  const max = a.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9), b = Buffer.alloc(44 + a.length * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40)
  a.forEach((v, i) => { const fade = loop ? 1 : Math.min(1, (a.length - i) / 300); b.writeInt16LE(Math.round((v / max) * peak * fade * 32767), 44 + i * 2) })
  const file = `content/${name}.wav`
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, b)
}

// Loops
{
  const n = 7
  const rain = filter(make(n, noise), 'band', 2600, 0.35, true)
  add(rain, filter(make(n, noise), 'low', 420, 0.7, true), 0, 0.9)
  for (let i = 0; i < 420; i++) add(rain, hit(0.03, 1800 + R() * 4500, 3, 0.004), R() * n, 0.5 + R() * 1.4, true)
  save('sounds/rain', rain, 0.6, true)
}
{
  const n = 6, flow = filter(make(n, noise), 'low', 300, 0.8, true)
  for (let i = 0; i < 90; i++) add(flow, drop(180 + R() * 420, 0.12 + R() * 0.12), R() * n, 0.05 + R() * 0.12, true)
  save('entities/canal/flow', flow, 0.6, true)
}
{
  const n = 5, burn = filter(make(n, noise), 'low', 190, 0.9, true)
  for (let i = 0; i < 55; i++) add(burn, hit(0.02, 1500 + R() * 3000, 2, 0.003), R() * n, 0.15 + R() * 0.7, true)
  save('entities/street_lamp/burn', burn, 0.5, true)
}

// Steps
save('entities/player/step', add(add(make(0.13), hit(0.13, 240, 1.2, 0.022, 'low'), 0, 2), hit(0.05, 2300, 1.2, 0.007), 0.004, 0.7), 0.95)
save('entities/player/step_wood', add(add(make(0.2), ring(0.2, 118, [[1, 1, 0.045], [2.3, 0.4, 0.025]])), hit(0.06, 900, 1.5, 0.01), 0, 0.8), 0.95)
save('entities/player/step_grass', filter(make(0.18, (t) => noise() * Math.sin(Math.PI * Math.min(1, t / 0.18)) ** 2 * (0.5 + 0.5 * R())), 'band', 1500, 0.6), 0.7)

// Things
save('sounds/take', add(add(make(0.6), hit(0.1, 900, 0.7, 0.03), 0, 0.5), ring(0.5, 660, [[1, 0.3, 0.16], [1.5, 0.22, 0.12]]), 0.05), 0.7)
save('sounds/drop', add(add(make(0.5), hit(0.1, 700, 0.7, 0.03), 0, 0.5), ring(0.42, 392, [[1, 0.3, 0.13], [0.75, 0.22, 0.12]]), 0.05), 0.7)
{
  const a = filter(make(1.1, (t) => noise() * (t < 0.09 ? t / 0.09 : Math.exp(-(t - 0.09) / 0.22))), 'low', 620, 0.9)
  for (let i = 0; i < 16; i++) add(a, hit(0.03, 1800 + R() * 3000, 2, 0.004), R() * 0.7, 0.5 + R())
  save('entities/street_lamp/light', a, 0.95)
}
const creak = (seconds, from, to) => {
  let ph = 0
  const buzz = make(seconds, (t) => { const k = t / seconds; ph += (from + (to - from) * k + Math.sin(t * 23) * 9) / RATE; return ((ph % 1) < 0.12 ? 1 : 0) * Math.sin(Math.PI * k) ** 0.6 * (0.6 + 0.4 * noise()) })
  return add(filter(buzz, 'band', 820, 5), filter(buzz, 'band', 1730, 7), 0, 0.6)
}
const clank = ring(0.7, 310, [[1, 1, 0.12], [2.76, 0.6, 0.09], [5.4, 0.35, 0.05], [8.9, 0.2, 0.03]])
save('entities/iron_gate/open', add(add(add(make(2.3), clank, 0, 0.5), creak(1.3, 62, 105), 0.25, 3), clank, 1.6, 0.9), 0.95)
save('entities/iron_gate/rattle', [0, 0.11, 0.19, 0.33].reduce((a, t, i) => add(a, clank, t, 0.9 - i * 0.18), make(0.9)), 0.8)
const knock = add(ring(0.3, 92, [[1, 1, 0.06], [2.1, 0.5, 0.03]]), hit(0.05, 700, 1, 0.008), 0, 0.8)
{
  const a = make(2.2), far = filter(knock, 'low', 170, 0.9)
  for (const t of [0, 0.22, 0.44]) add(a, knock, t)
  for (const t of [1.2, 1.46, 1.72]) add(a, far, t, 0.8)
  save('entities/cellar_door/knock', a, 0.95)
}
save('entities/cellar_door/thud', knock, 0.9)
save('entities/cellar_door/unlock', add(add(add(make(1.9), clank, 0, 0.35), clank, 0.16, 0.5), add(creak(1.1, 48, 80), knock, 0.95, 0.5), 0.4, 2), 0.95)
save('entities/chapel_yard/bell', ring(5, 220, [[0.5, 0.5, 1.9], [1, 0.8, 1.4], [1.19, 0.5, 1.1], [1.5, 0.3, 0.8], [2, 0.6, 0.7], [2.67, 0.25, 0.4], [3.01, 0.2, 0.3]]), 0.95)
{
  const a = make(1.6)
  for (const [t, g] of [[0, 1], [0.13, 0.4], [0.27, 0.2], [0.42, 0.1], [0.8, 0.5], [0.93, 0.2]]) add(a, drop(620, 0.16), t, g)
  save('entities/well/drip', a, 0.75)
}

// Music: sixteen slow bars in D minor. A lute that keeps losing its thread, over a drone.
{
  const bar = 2.5, n = bar * 16, music = make(n)
  const pluck = (f, seconds = 3.2) => { // Karplus-Strong string
    const size = Math.round(RATE / f), line = filter(make(size / RATE, noise), 'low', 2400), out = make(seconds)
    for (let i = 0; i < out.length; i++) { const k = i % size; out[i] = line[k]; line[k] = 0.498 * (line[k] + line[(k + 1) % size]) }
    return out.map((v, i) => v * Math.min(1, (out.length - i) / 2000))
  }
  const note = (semis) => 146.83 * 2 ** (semis / 12) // from D3
  // [bar, beat, semitones above D3]
  const tune = [[0, 0, 0], [0, 1, 7], [0, 2, 12], [1, 0, 15], [1, 2, 14], [2, 0, 12], [2, 1.5, 10], [3, 0, 7], [4, 0, -4], [4, 1, 8], [4, 2, 12], [5, 0, 15], [5, 2, 17], [6, 0, 14], [6, 2, 10], [7, 0, 9],
    [8, 0, 0], [8, 1, 7], [8, 2, 14], [9, 0, 15], [9, 1.5, 12], [10, 0, 3], [10, 1, 10], [10, 2, 15], [11, 0, 19], [12, 0, -2], [12, 1, 10], [12, 2, 14], [13, 0, 13], [13, 2, 9], [14, 0, 0], [14, 1, 7], [14, 2, 12]]
  const strings = make(n)
  for (const [b, beat, s] of tune) add(strings, pluck(note(s)), (b + beat / 3) * bar + R() * 0.03, 0.75 + R() * 0.35, true)
  add(music, strings, 0, 1)
  for (const [t, g] of [[0.19, 0.3], [0.43, 0.22], [0.71, 0.15], [1.1, 0.09]]) add(music, filter(strings, 'low', 1500, 0.7, true), t, g, true) // a stone street's echo
  const whole = (f) => Math.round(f * n) / n // whole cycles, so the drone meets itself
  add(music, make(n, (t) => [[73.4, 0.5], [110, 0.35], [146.8, 0.4], [147.1, 0.3], [220, 0.16]].reduce((s, [f, l], i) => s + Math.sin(TAU * whole(f) * t) * l * (0.6 + 0.4 * Math.sin((TAU * (i + 1) * t) / n + i)), 0)), 0, 0.09)
  const dark = filter(music, 'low', 4200, 0.7, true)
  save('sounds/music', dark.filter((_, i) => i % 2 === 0), 0.8, true, RATE / 2)
}

// The wood. Kept last, so that the sounds above stay as they are.
const chirp = (from, to, len, warble = 0) => { let ph = 0; return make(len, (t) => { const k = t / len; ph += (TAU * (from + (to - from) * k + Math.sin(TAU * 38 * t) * warble)) / RATE; return Math.sin(ph) * Math.sin(Math.PI * k) ** 1.4 }) }
{
  const n = 14, wood = filter(make(n, (t) => noise() * (0.6 + 0.4 * Math.sin((TAU * 2 * t) / n))), 'low', 520, 0.6, true).map((v) => v * 0.55)
  const calls = [
    (at, g) => { for (let k = 0; k < 4; k++) add(wood, chirp(3600 - k * 180, 4300 - k * 180, 0.09), at + k * 0.13, g, true) },
    (at, g) => { add(wood, chirp(2500, 2350, 0.2, 60), at, g, true); add(wood, chirp(2050, 1950, 0.3, 40), at + 0.26, g, true) },
    (at, g) => { for (let k = 0; k < 9; k++) add(wood, chirp(4800, 4100, 0.035), at + k * 0.055, g * 0.8, true) },
    (at, g) => { add(wood, chirp(2900, 3900, 0.16, 90), at, g, true); add(wood, chirp(3700, 2700, 0.2, 120), at + 0.18, g, true); add(wood, chirp(3100, 3500, 0.12), at + 0.42, g, true) },
  ]
  for (let i = 0; i < 17; i++) calls[i % 4](R() * n, 0.12 + R() * 0.3)
  for (const at of [3.1, 9.6]) { add(wood, chirp(660, 640, 0.22), at, 0.3, true); add(wood, chirp(528, 520, 0.34), at + 0.42, 0.3, true) } // a cuckoo, a long way off
  save('sounds/birds', wood, 0.55, true)
}
{
  const n = 4, whole = (f) => Math.round(f * n) / n
  const buzz = make(n, (t) => [[196, 1], [203, 0.8], [221, 0.6], [398, 0.4]].reduce((s, [f, l], i) => s + (((whole(f) * t) % 1) * 2 - 1) * l * (0.55 + 0.45 * Math.sin((TAU * (i + 1) * t) / n + i * 2)), 0))
  save('entities/hives/buzz', filter(buzz, 'band', 620, 0.8, true), 0.5, true)
  save('entities/hives/sting', filter(make(0.9, (t) => (((260 + Math.sin(t * 31) * 40) * t) % 1 * 2 - 1) * Math.sin(Math.PI * Math.min(1, t / 0.9))), 'band', 900, 1), 0.8)
  save('entities/hives/smoke', filter(make(1.2, (t) => noise() * Math.sin(Math.PI * Math.min(1, t / 1.2)) ** 2), 'low', 900, 0.7), 0.7)
}
{
  // Four paddles a turn, and the third one knocks.
  const n = 3.2, turn = filter(make(n, (t) => noise() * (0.5 + 0.5 * Math.sin(TAU * 1.25 * t))), 'low', 700, 0.7, true)
  for (let k = 0; k < 4; k++) { add(turn, creak(0.6, 38, 52), k * 0.8, 0.7, true); if (k === 2) add(turn, knock, k * 0.8 + 0.4, 1.1, true); for (let j = 0; j < 7; j++) add(turn, drop(260 + R() * 500, 0.1), k * 0.8 + R() * 0.7, 0.14, true) }
  save('entities/millwheel/turn', turn, 0.7, true)
}
{
  const rush = filter(make(3.4, (t) => noise() * Math.min(1, Math.max(0, t - 0.7) / 0.5) * Math.exp(-Math.max(0, t - 1.4) / 0.9)), 'low', 1100, 0.7)
  save('entities/sluice/open', add(add(add(make(3.4), creak(0.9, 50, 90), 0, 1.6), knock, 0.8, 0.9), rush, 0, 1.5), 0.95)
}
{
  const a = make(1.5), slash = filter(make(0.22, (t) => noise() * Math.sin(Math.PI * (t / 0.22)) ** 2), 'band', 2400, 0.8)
  for (const t of [0, 0.4, 0.85]) { add(a, slash, t, 1); for (let k = 0; k < 6; k++) add(a, hit(0.03, 900 + R() * 2200, 2, 0.006), t + 0.1 + R() * 0.15, 0.8) }
  save('entities/brambles/cut', a, 0.9)
}
save('entities/player/step_earth', add(hit(0.14, 170, 1, 0.026, 'low'), hit(0.07, 1100, 0.9, 0.012), 0.005, 0.3), 0.85)
{
  // Twenty-four bars in D major: the same lute, awake. A whistle has the tune from the first beat, a second one joins
  // it for the repeat, and a hand drum keeps them walking.
  const beat = 0.5, bar = beat * 4, bars = 24, n = bar * bars, music = make(n), note = (s) => 146.83 * 2 ** (s / 12)
  const string = (f, seconds = 1.9) => { const size = Math.round(RATE / f), line = filter(make(size / RATE, noise), 'low', 3400), out = make(seconds); for (let i = 0; i < out.length; i++) { const k = i % size; out[i] = line[k]; line[k] = 0.4975 * (line[k] + line[(k + 1) % size]) } return out.map((v, i) => v * Math.min(1, (out.length - i) / 2000)) }
  const I = [0, 7, 12, 16], IV = [5, 12, 17, 21], V = [-5, 7, 11, 14], vi = [-3, 9, 12, 16]
  const chords = [I, I, IV, I, vi, V, IV, V, I, I, IV, I, vi, V, IV, I, vi, IV, I, V, vi, IV, V, V]
  const strings = make(n)
  chords.forEach((c, b) => [0, 2, 1, 3, 2, 1, 3, 2].forEach((k, i) => add(strings, string(note(c[k])), b * bar + i * (beat / 2) + R() * 0.012, i ? 0.4 + R() * 0.18 : 0.9, true)))
  add(music, strings, 0, 0.8)
  for (const [t, g] of [[0.11, 0.2], [0.23, 0.12]]) add(music, filter(strings, 'low', 2200, 0.7, true), t, g, true)
  // Each bar is a run of [semitones above D3, beats].
  const first = [[[24, 1], [26, 0.5], [28, 0.5], [31, 2]], [[28, 1], [31, 1], [28, 2]], [[29, 1.5], [31, 0.5], [33, 2]], [[31, 1], [28, 1], [24, 2]], [[28, 1.5], [26, 0.5], [24, 1], [21, 1]], [[23, 1], [26, 1], [31, 2]]]
  const tune = [
    ...first, [[33, 1], [31, 0.5], [29, 0.5], [28, 1], [26, 1]], [[26, 1], [23, 1], [26, 2]],
    ...first, [[29, 1], [28, 1], [26, 1], [29, 1]], [[28, 1], [24, 3]],
    [[33, 1.5], [31, 0.5], [28, 2]], [[29, 1], [33, 1], [36, 2]], [[36, 1], [31, 1], [28, 2]], [[26, 1], [28, 1], [23, 2]],
    [[28, 0.5], [31, 0.5], [33, 1], [31, 1], [28, 1]], [[29, 2], [33, 1], [31, 1]], [[31, 1.5], [29, 0.5], [28, 1], [26, 1]], [[26, 2], [23, 2]],
  ]
  const whistle = (s, d) => { let ph = 0; return make(d, (t) => { ph += (TAU * note(s) * (1 + Math.sin(TAU * 5.2 * t) * 0.005 * Math.min(1, t / 0.3))) / RATE; return (Math.sin(ph) + Math.sin(ph * 2) * 0.22 + Math.sin(ph * 3) * 0.06 + noise() * 0.03) * Math.min(1, t / 0.04, (d - t) / 0.08) }) }
  const scale = [0, 2, 4, 5, 7, 9, 11], below = (s) => { const k = Math.floor(s / 12) * 7 + scale.indexOf(s % 12) - 2; return Math.floor(k / 7) * 12 + scale[k % 7] } // a third down
  tune.forEach((run, b) => { let at = b * bar; for (const [s, len] of run) { add(music, whistle(s, len * beat * 0.95), at, 0.34, true); if (b >= 8) add(music, whistle(below(s), len * beat * 0.95), at + 0.01, 0.14, true); at += len * beat } })
  const drum = add(ring(0.3, 150, [[1, 1, 0.07], [1.6, 0.5, 0.04]]), hit(0.06, 900, 1, 0.012), 0, 0.5)
  for (let b = 0; b < bars; b++) for (const [at, g] of [[0, 0.45], [1.5, 0.2], [2, 0.32], [3, 0.2]]) add(music, drum, b * bar + at * beat, g, true)
  save('sounds/music_wood', filter(music, 'low', 4600, 0.7, true).filter((_, i) => i % 2 === 0), 0.8, true, RATE / 2)
}
