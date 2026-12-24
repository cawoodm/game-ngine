// The wood: its tiles, people, trees, props and items. Drawn with the same tools as the ward.
import { Surface, rng, clamp, smooth, hex, shade, mix } from './paint.mjs'
import { character, sheet } from './sprites.mjs'

export const WOOD = {
  grass: 0,       // 4x4 blocks
  canopy: 4,
  path: 32,
  trunks: 36,     // 4 wide: the front of the forest
  flowersA: 44, flowersB: 45, fern: 46, stones: 47, mushrooms: 52,
  tufts: 64,      // + 1 north, 2 south, 4 west, 8 east: grass growing over the edge of a path
  leaves: 80,     // the same for leaves hanging over the edge of a clearing
}
const TAU = Math.PI * 2
const block = (size, fn) => { const s = new Surface(size, size); s.fill(0, 0, size, size, fn); return s }
/** Smooth noise that repeats every `size` pixels. */
function cloud(seed, size, cell) {
  const n = size / cell, R = rng(seed), v = Array.from({ length: n * n }, () => R())
  return (x, y) => {
    const u = (((x / cell) % n) + n) % n, w = (((y / cell) % n) + n) % n, a = Math.floor(u), b = Math.floor(w), p = smooth(0, 1, u - a), q = smooth(0, 1, w - b)
    const g = (i, j) => v[(j % n) * n + (i % n)]
    return (g(a, b) * (1 - p) + g(a + 1, b) * p) * (1 - q) + (g(a, b + 1) * (1 - p) + g(a + 1, b + 1) * p) * q
  }
}
const N = 128
const lush = cloud(61, N, 32), tone = cloud(62, N, 8)

function grass() {
  const R = rng(60), s = block(N, (x, y) => ({ c: shade(mix(hex(0x557a35), hex(0x72943f), lush(x, y)), 0.84 + tone(x, y) * 0.2 + R() * 0.06), z: tone(x, y) * 1.4 }))
  for (let k = 0; k < 900; k++) {
    const x = Math.floor(R() * N), y = Math.floor(R() * N), tall = 3 + Math.floor(R() * 3), lean = Math.floor(R() * 3) - 1, c = mix(hex(0x5f8a38), hex(0xa3bd58), R() * 0.8)
    for (let j = 0; j < tall; j++) s.set((x + (j > 1 ? lean : 0) + N) % N, (y - j + N) % N, shade(c, 0.72 + j * 0.12), 1 + j * 0.5, { ty: 0.1, tx: lean * 0.15 })
  }
  return s
}
function path() {
  const R = rng(70), pebbles = Array.from({ length: 110 }, () => ({ x: R() * N, y: R() * N, r: 1 + R() * 2.2, k: 0.9 + R() * 0.4 }))
  const near = (a, b) => { const v = Math.abs(a - b); return v > N / 2 ? N - v : v }
  return block(N, (x, y) => {
    const p = pebbles.find((q) => Math.hypot(near(x, q.x), near(y, q.y) * 1.25) < q.r)
    if (p) return { c: shade(hex(0xa3957a), p.k), z: 2.2 + p.r * 0.4 }
    return { c: shade(mix(hex(0x8a6b45), hex(0xa58558), lush(x + 40, y)), 0.86 + tone(x, y) * 0.2 + R() * 0.07), z: tone(x + 9, y) * 2 }
  })
}
/** Domes of leaves seen from above. */
function canopy() {
  const R = rng(80), crowns = [], leaf = Array.from({ length: N * N }, () => R())
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) crowns.push({ x: ((c + (r % 2) * 0.5 + (R() - 0.5) * 0.5) * N) / 4, y: ((r + 0.5 + (R() - 0.5) * 0.4) * N) / 4, k: 0.85 + R() * 0.3, warm: R() })
  const off = (a, b) => { let v = a - b; if (v > N / 2) v -= N; if (v < -N / 2) v += N; return v }
  return block(N, (x, y) => {
    let best = 1e9, second = 1e9, q = crowns[0]
    for (const c of crowns) { const d = Math.hypot(off(x, c.x), off(y, c.y)) + tone(x * 3, y * 3) * 5; if (d < best) { second = best; best = d; q = c } else if (d < second) second = d }
    const dome = clamp(1 - best / 25), gap = smooth(0, 6, second - best), speck = leaf[(y >> 1) * N + (x >> 1)]
    const c = mix(hex(0x35592a), mix(hex(0x5f8d35), hex(0x86a23c), q.warm), clamp(dome * 0.9 + speck * 0.45 - 0.1))
    return { c: shade(c, q.k * (0.55 + gap * 0.45) * (0.82 + speck * 0.32)), z: Math.sqrt(dome) * 9 + speck * 2.4, e: 0.5, ty: off(q.y, y) * 0.022, tx: off(x, q.x) * 0.022 }
  })
}
function trunks() {
  const s = new Surface(N, 32), R = rng(90), hang = cloud(91, N, 8), posts = [[9, 4], [33, 3], [50, 5], [77, 3], [93, 4], [117, 3]]
  s.fill(0, 0, N, 32, (x, y) => {
    const edge = 11 + hang(x, 0) * 11, speck = R()
    if (y < edge) return { c: shade(mix(hex(0x47702e), hex(0x7d9c3b), speck * 0.7 + (edge - y) * 0.012), y > edge - 2.5 ? 0.55 : 0.95), z: 6 + speck * 2, ty: -0.35, e: 0.4 }
    const p = posts.find(([cx, w]) => Math.abs(x - cx) <= w)
    if (p && y < 30) { const u = (x - p[0]) / (p[1] + 1); return { c: shade(hex(0x6e5338), 0.62 + (x % 3 === 0 ? -0.12 : 0.08) + clamp((y - edge) / 20) * 0.3), z: 5 * Math.sqrt(1 - u * u), ty: -0.4 } }
    const low = y > 25 + hang(x + 50, 0) * 5
    return low ? { c: shade(hex(0x5f8237), 0.7 + speck * 0.3), z: 1.5 + speck, ty: -0.2 } : { c: shade(hex(0x1c2c1c), 0.8 + speck * 0.35), z: 0, ty: -0.2 }
  })
  return s
}
/** One of the sixteen ways an edge can creep in from the sides. */
function fringe(source, bits, depth, ragged, seed, dark) {
  const wave = cloud(seed, 32, 4)
  return block(32, (x, y) => {
    const d = Math.min(bits & 1 ? y : 99, bits & 2 ? 31 - y : 99, bits & 4 ? x : 99, bits & 8 ? 31 - x : 99)
    const along = (bits & 3) && Math.min(bits & 1 ? y : 99, bits & 2 ? 31 - y : 99) === d ? wave(x, 0) : wave(0, y), reach = depth + along * ragged
    if (d > reach) return null
    const i = (y + 32) * source.w + x + 32
    return { c: shade([source.rgb[i * 3], source.rgb[i * 3 + 1], source.rgb[i * 3 + 2]], d > reach - 1.5 ? dark : 1), z: source.z[i] + 2 }
  })
}

export function woodTiles() {
  const s = new Surface(256, 384), n = new Surface(256, 384), R = rng(95)
  const put = (id, b, k = 0.7, wrap = false) => { const x = (id % 8) * 32, y = Math.floor(id / 8) * 32; s.blit(b, x, y); n.blit(b.normals(k, wrap), x, y) }
  const g = grass(), c = canopy()
  put(WOOD.grass, g, 0.45, true); put(WOOD.canopy, c, 0.5, true); put(WOOD.path, path(), 0.5, true); put(WOOD.trunks, trunks(), 0.5)
  for (let m = 1; m < 16; m++) { put(WOOD.tufts + m, fringe(g, m, 2, 6, 71, 0.72), 0.4); put(WOOD.leaves + m, fringe(c, m, 5, 9, 81, 0.5), 0.45) }
  const draw = (id, f) => { const b = new Surface(32, 32); f(b); put(id, b, 0.6) }
  const flowers = (petals, middle) => (b) => {
    for (let k = 0; k < 7; k++) {
      const x = 4 + Math.floor(R() * 23), y = 6 + Math.floor(R() * 21), p = petals[k % petals.length]
      for (let j = 1; j < 4; j++) b.set(x, y + j, hex(0x4a7030), 1)
      for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x + a, y + d, hex(p), 2.4)
      b.set(x, y, hex(middle), 3)
    }
  }
  draw(WOOD.flowersA, flowers([0xf3efe0, 0xf3efe0, 0xe7cf5c], 0xe8b43c)); draw(WOOD.flowersB, flowers([0x8c79c9, 0x6f8fd6, 0xb58ad0], 0xf0e2a0))
  draw(WOOD.fern, (b) => { for (let a = 0; a < 9; a++) { const t = (a / 8) * Math.PI, l = 9 + R() * 4; for (let r = 2; r < l; r++) { const x = 16 + Math.cos(t) * r, y = 21 - Math.sin(t) * r * 0.8 + r * r * 0.03; b.set(x, y, shade(hex(0x5c8a37), 0.75 + r * 0.045), 2 + r * 0.2); if (r % 2) { b.set(x + 1, y + 1, shade(hex(0x4b7530), 0.9), 1.4); b.set(x - 1, y + 1, shade(hex(0x6c993f), 1), 1.4) } } } })
  draw(WOOD.stones, (b) => { for (const [cx, cy, r] of [[11, 18, 6], [21, 21, 4.4], [19, 12, 3]]) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = (x / r) ** 2 + (y / (r * 0.75)) ** 2; if (d <= 1) b.set(cx + x, cy + y, y < -r * 0.25 && R() < 0.5 ? hex(0x6d8a4a) : shade(hex(0x9a978c), 0.8 + R() * 0.15), 5 * Math.sqrt(1 - d)) } })
  draw(WOOD.mushrooms, (b) => { for (const [cx, cy, r] of [[12, 17, 4], [20, 21, 3], [18, 13, 2.4]]) { for (let j = 0; j < 5; j++) for (let x = -1; x <= 1; x++) b.set(cx + x, cy + j, hex(0xe6dcc2), 2); for (let y = -r; y <= 1; y++) for (let x = -r; x <= r; x++) if ((x / r) ** 2 + (y / r) ** 2 <= 1) b.set(cx + x, cy + y, (x + y * 2) % 4 === 0 ? hex(0xf2e8d2) : hex(0xb4502f), 4) } })
  return { color: s, normal: n }
}

const WOODEN = hex(0x7a5a3b), BARK = hex(0x6b5139), STONE = hex(0x9a958a), R = rng(17)
/** Heaps of leaves over whatever holds them up. */
function crown(p, blobs, dark, light) {
  for (const [cx, cy, r] of blobs) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const speck = R(), d = Math.hypot(x, y * 1.12) / r + (speck - 0.5) * 0.14
    if (d > 1) continue
    p.put(Math.round(cx + x), Math.round(cy + y), shade(mix(dark, light, clamp(0.25 + speck * 0.45 - (y / r) * 0.35 + (1 - d) * 0.15)), d > 0.86 ? 0.66 : 1), 9 * Math.sqrt(Math.max(0, 1 - d * d)) + speck * 2, { tx: (x / r) * 0.35, ty: (-y / r) * 0.35 })
  }
}
const oak = (p) => {
  p.blob(39.5, 90, 13, 4.5, hex(0x4b6a2e), 1)
  for (let y = 54; y < 92; y++) { const w = 5 + Math.max(0, y - 80) * 0.55; for (let x = -Math.floor(w); x <= w; x++) p.put(39.5 + x, y, shade(BARK, 0.72 + ((x + 40) % 3 === 0 ? -0.14 : 0.12) + (y > 66 ? 0.15 : 0)), 6 * Math.sqrt(1 - (x / (w + 1)) ** 2), { ty: -0.25 }) }
  crown(p, [[20, 40, 17], [59, 40, 17], [39, 48, 18], [28, 23, 18], [52, 22, 18], [40, 34, 21]], hex(0x3a6429), hex(0x9bb845))
}
const birch = (p) => {
  p.blob(27.5, 91, 9, 3.6, hex(0x4b6a2e), 1)
  for (let y = 38; y < 93; y++) { const w = y > 86 ? 4 : 3; for (let x = -w; x <= w; x++) p.put(27.5 + x, y, (y * 7 + x * 3) % 23 < 3 && x > -w + 1 ? hex(0x3c3a36) : shade(hex(0xe5dfd0), 0.88 + (x / w) * -0.1), 4 * Math.sqrt(1 - (x / (w + 1)) ** 2), { ty: -0.2 }) }
  crown(p, [[17, 48, 11], [38, 46, 11], [16, 32, 12], [39, 30, 12], [27, 17, 14], [28, 36, 14]], hex(0x567f30), hex(0xc2cf5c))
}
function brook(run) {
  // The course bends but ends where it began, so that two lengths join at the bridge.
  return (p) => {
    const T = rng(33), bed = Array.from({ length: 80 }, () => ({ x: 14 + T() * 36, y: T() * 256, r: 1.4 + T() * 2.6, k: 0.75 + T() * 0.4 }))
    for (let y = 0; y < 256; y++) {
      const mid = 31.5 + Math.sin((y / 256) * TAU * 2) * 5, wide = 14.5 + Math.sin(y * 0.21) * 1.2 + Math.sin(y * 0.47) * 0.9
      for (let x = 0; x < 64; x++) {
        const d = Math.abs(x - mid), side = Math.sign(x - mid)
        if (d > wide) continue
        const stone = bed.find((b) => Math.hypot(x - b.x, (y - b.y) * 1.2) < b.r), depth = run === 0 ? 3.5 : wide - 3
        if (d > wide - 3) { p.put(x, y, shade(hex(0x6b5638), 0.75 + R() * 0.25), 2, { tx: -side * 0.6 }); continue }
        if (d < depth && !(stone && stone.k > (run ? 1.05 : 0.95))) {
          const flow = ((run - 1) / 3) * TAU, h = Math.sin((y / 256) * TAU * 18 - flow + Math.sin(x * 0.5) * 1.1) + Math.sin((y / 256) * TAU * 11 - flow + x * 0.7) * 0.6
          p.put(x, y, run ? mix(hex(0x2f6a78), hex(0xa9d8d2), smooth(0.4, 1.7, h)) : shade(hex(0x4e7276), 0.9 + Math.sin(y * 0.3) * 0.1), h * 0.9, { ty: 0.1 })
        } else p.put(x, y, stone ? shade(STONE, stone.k) : shade(hex(0x77684c), 0.72 + R() * 0.2), stone ? 3.5 : 0.8)
      }
    }
  }
}
const pond = (low, f) => (p) => {
  for (let y = 0; y < 104; y++) for (let x = 0; x < 112; x++) {
    const a = Math.atan2(y - 52, x - 56), d = Math.hypot((x - 56) / 54, (y - 52) / 50) + Math.sin(a * 5) * 0.03 + Math.sin(a * 3 + 1) * 0.03
    if (d > 0.97) continue
    const h = Math.sin(x * 0.22 + y * 0.31 + f * 2.2) + Math.sin(x * 0.13 - y * 0.27 - f * 1.7)
    if (d > 0.9) p.put(x, y, shade(hex(0x6b5638), 0.75 + R() * 0.25), 2)
    else if (low && d > 0.42) p.put(x, y, shade(hex(0x5f5138), 0.75 + R() * 0.18 + (Math.sin(d * 46) > 0.6 ? 0.14 : 0)), Math.sin(d * 46) * 0.6)
    else p.put(x, y, mix(hex(0x2b5f70), hex(0x9ccfd0), smooth(1.1, 2, h) * 0.8 + smooth(0.5, 0.95, d) * 0.16), h * 0.5)
  }
  if (!low) for (const [cx, cy] of [[30, 36], [38, 44], [80, 70]]) { p.blob(cx, cy, 5, 3.4, hex(0x6d9a45), 2); p.put(cx + 2, cy - 1, hex(0xf6e4ee), 4) }
}
const sluice = (open) => (p) => {
  for (const x of [2, 32]) { p.rect(x, 6, 6, 40, WOODEN, 5, { ty: -0.2 }); p.rect(x, 4, 6, 3, shade(WOODEN, 1.3), 6) }
  p.rect(0, 12, 40, 4, shade(WOODEN, 1.15), 6)
  const lift = open ? -11 : 0
  for (let k = 0; k < 4; k++) p.rect(8, 22 + k * 6 + lift, 24, 5, shade(WOODEN, 0.8 + (k % 2) * 0.14), 4); p.rect(18, 4 + lift / 3, 4, 26 + lift / 2, shade(WOODEN, 1.2), 6); p.rect(13, 2, 14, 3, hex(0x565b69), 6)
  if (open) for (let y = 34; y < 47; y++) for (let x = 8; x < 32; x++) p.put(x, y, mix(hex(0x3d7f8a), hex(0xe4f5ee), (Math.sin(x * 1.3) + Math.sin(x * 0.6 + y * 0.4) + 2) / 4), 2 + Math.sin(x) * 1.2)
}
function mill(p) {
  for (let y = 70; y < 126; y++) for (let x = 8; x < 120; x++) {
    const beam = (x - 8) % 28 < 4 || y < 74 || (y > 94 && y < 98), low = y > 108
    const stone = low ? ((x + ((y >> 3) % 2) * 6) % 12 === 0 || y % 8 === 0) : false
    p.put(x, y, low ? shade(STONE, stone ? 0.5 : 0.78 + R() * 0.16) : beam ? shade(WOODEN, 0.8 + R() * 0.12) : shade(hex(0xe2d2a8), 0.86 + R() * 0.08), beam ? 5 : 3, { ty: -0.45 })
  }
  for (let y = 88; y < 126; y++) for (let x = 54; x < 74; x++) if (Math.hypot(x - 63.5, Math.min(0, y - 98)) < 10) p.put(x, y, shade(hex(0x6b4a30), x % 5 === 0 ? 0.55 : 0.95), 3, { ty: -0.3 })
  p.rect(70, 108, 2, 3, hex(0xc9a24e), 5)
  for (const wx of [20, 92]) { p.rect(wx, 78, 16, 15, shade(WOODEN, 0.7), 5, { ty: -0.3 }); p.rect(wx + 2, 80, 12, 11, hex(0x7fa7b5), 2, { ty: -0.3 }); p.rect(wx + 7, 80, 2, 11, shade(WOODEN, 0.7), 5); p.rect(wx + 1, 93, 14, 4, hex(0x5d8a3a), 6); for (let k = 0; k < 5; k++) p.rect(wx + 2 + k * 3, 92, 2, 2, hex(k % 2 ? 0xd9534a : 0xf0d75c), 7) }
  // Thatch
  for (let y = 4; y < 80; y++) { const spread = 44 + Math.min(20, (y - 4) * 0.42); for (let x = Math.ceil(63.5 - spread); x <= 63.5 + spread; x++) { const ragged = 74 + ((x * 7) % 5); if (y > ragged) continue; const course = (y + ((x * 3) % 4)) % 13, ridge = y < 12
    p.put(x, y, shade(ridge ? hex(0x9a7c45) : mix(hex(0xb8964f), hex(0xd8bb6c), R()), course < 2 ? 0.62 : 0.84 + (x % 3) * 0.05), 8 + (ridge ? 2 : 0) - course * 0.12, { ty: y < 8 ? 0.5 : -0.34, tx: Math.abs(x - 63.5) > spread - 4 ? Math.sign(x - 63.5) * 0.5 : 0 }) } }
  p.rect(88, 0, 13, 22, shade(STONE, 0.9), 11, { ty: -0.4 }); p.rect(91, 1, 7, 4, hex(0x1b1a18), 4)
}
const wheel = (f) => (p) => {
  // Seen almost edge on: paddles rise and fall past the axle.
  for (const x of [5, 32]) for (let y = 4; y < 76; y++) { const w = Math.sqrt(1 - ((y - 40) / 37) ** 2); for (let k = 0; k < 3; k++) p.put(x + k, y, shade(WOODEN, 0.7 + w * 0.35), 3 + w * 5) }
  for (let k = 0; k < 9; k++) { const a = ((k + f / 4) / 9) * Math.PI, y = 40 - Math.cos(a) * 34, near = Math.sin(a); p.rect(6, Math.round(y), 28, 4, shade(hex(0x8d6a45), 0.55 + near * 0.5), 3 + near * 6, { ty: Math.cos(a) * 0.5 }) }
  p.blob(19.5, 40, 5, 5, hex(0x5c4631), 12)
}
const thorns = (cut) => (p) => {
  if (cut) { for (let k = 0; k < 26; k++) { const side = k % 2, x = (side ? 60 : 2) + R() * 10, y = 26 + R() * 18; p.rect(Math.round(x), Math.round(y), 5, 1, hex(k % 3 ? 0x5f7a36 : 0x7a5238), 2) } return }
  crown(p, [[13, 30, 13], [58, 30, 13], [35, 33, 14], [24, 20, 13], [47, 19, 13]], hex(0x2f4f26), hex(0x6f8c3c))
  for (let k = 0; k < 9; k++) { let x = 4 + R() * 60, y = 12 + R() * 26, a = R() * TAU; for (let j = 0; j < 26; j++) { a += 0.13; x += Math.cos(a) * 1.1; y += Math.sin(a) * 0.8; if (x > 1 && x < 70 && y > 5 && y < 46) p.put(Math.round(x), Math.round(y), shade(hex(0x9a4f43), 0.85 + (j % 3) * 0.1), 12) } }
  for (let k = 0; k < 16; k++) p.blob(6 + R() * 58, 12 + R() * 30, 1.6, 1.6, hex(k % 3 ? 0x3a2340 : 0x8e2f3f), 3, { lift: 11 })
}
const hives = (p) => {
  p.rect(2, 34, 60, 4, shade(WOODEN, 1.1), 5); for (const x of [5, 30, 55]) p.rect(x, 38, 4, 9, WOODEN, 4)
  for (const cx of [12, 32, 52]) for (let y = 0; y < 24; y++) { const w = 9.4 * Math.sqrt(1 - ((23 - y) / 24) ** 2 * 0.98); for (let x = -Math.floor(w); x <= w; x++) p.put(cx + x, 11 + y, (Math.abs(x) < 2.6 && y > 17) ? hex(0x2a1c10) : shade(hex(0xd9b15c), y % 5 === 0 ? 0.62 : 0.95 + R() * 0.08), 8 * Math.sqrt(1 - (x / (w + 1)) ** 2) + (y % 5 ? 1 : 0)) }
  for (const [x, y] of [[20, 8], [41, 6], [44, 25], [24, 29], [58, 9], [6, 6]]) { p.rect(x, y, 2, 2, hex(0xf3c93f), 9); p.put(x + 1, y, hex(0x201a12), 9) }
}
const stump = (p) => {
  for (let y = 15; y < 36; y++) { const w = 13 + Math.max(0, y - 27) * 0.5; for (let x = -Math.floor(w); x <= w; x++) p.put(19.5 + x, y, R() < 0.16 ? hex(0x6f8f3c) : shade(BARK, 0.75 + ((x + 60) % 4 === 0 ? -0.18 : 0.1)), 7 * Math.sqrt(1 - (x / (w + 1)) ** 2), { ty: -0.3 }) }
  for (let y = -7; y <= 7; y++) for (let x = -13; x <= 13; x++) { const d = Math.hypot(x / 13, y / 7); if (d <= 1) p.put(19.5 + x, 15 + y, d > 0.86 ? shade(BARK, 1.1) : shade(hex(0xcaa773), Math.sin(d * 24) > 0.3 ? 0.82 : 1), 7) }
  for (const [x, y, r] of [[9, 14, 5], [13, 22, 5.5], [28, 26, 5], [31, 17, 3.6], [8, 30, 4]]) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b * 1.3) + R() * 1.4 < r) p.put(Math.round(x + a), Math.round(y + b), shade(hex(0x86ab3e), 0.75 + R() * 0.4), 9 + R() * 2)
}
const clampFire = (f) => (p) => {
  for (let y = 0; y < 38; y++) { const w = 30 * Math.sqrt(1 - ((37 - y) / 38) ** 2); for (let x = -Math.floor(w); x <= w; x++) { const turf = (Math.floor((x + 60 + ((y >> 2) % 2) * 5) / 10) + (y >> 2)) % 3; p.put(31.5 + x, 32 + y, shade([hex(0x4e4a2f), hex(0x5a4a34), hex(0x465029)][turf], 0.85 + R() * 0.25), 12 * Math.sqrt(Math.max(0, 1 - (x / (w + 1)) ** 2)), { ty: (18 - y) * 0.02 }) } }
  for (const [x, y] of [[20, 52], [42, 56], [31, 46]]) { p.rect(x, y, 4, 3, hex(0x1b120c), 6); p.put(x + 1 + (f % 2), y + 1, hex(0xff9a3c), 6) }
  for (let k = 0; k < 4; k++) { const t = ((k + f / 3) % 4) / 4, r = 3.4 + t * 5; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) < r && ((Math.round(a) + Math.round(b) + 40) % 2 || t < 0.4)) p.put(Math.round(31 + Math.sin(t * 6 + 1) * 5 + a), Math.round(31 - t * 24 + b), shade(hex(0xd5d3cc), 0.92 + (a - b) / r * 0.06), 3) }
}
const poppies = (down) => (p) => {
  const T = rng(44)
  for (let row = 0; row < 4; row++) for (let k = 0; k < 11; k++) {
    const x = Math.round(3 + k * 8.6 + T() * 4 + (row % 2) * 3), y = 16 + row * 9 + Math.round(T() * 3), c = hex([0xd8453b, 0xc23a4a, 0xe0604a, 0x9a5fb0][Math.floor(T() * 4)])
    if (x > 91) continue
    if (down) { p.rect(x, y, 6, 1, hex(0x5d7a3a), 1); p.blob(x + 6, y, 1.8, 1.3, shade(c, 0.7), 2); if (k % 3 === 0) p.blob(x, y + 3, 5, 1.8, hex(0x5f8c92), 0.6); continue }
    p.rect(x, y - 6, 1, 8, hex(0x5a8038), 1); p.rect(x - 2, y - 1, 2, 1, hex(0x6c9440), 1); p.rect(x + 1, y - 2, 2, 1, hex(0x6c9440), 1)
    p.blob(x, y - 8, 3.2, 2.8, c, 4); p.rect(x, y - 8, 1, 1, hex(0x1d1518), 5)
  }
}
const flutter = (f) => (p) => {
  const open = [3, 2, 1, 2][f % 4]
  for (const [cx, cy, c, k] of [[12, 14, 0xf3c94a, 0], [33, 24, 0xf0ece0, 2], [20, 36, 0x7ea6dc, 4]]) {
    const a = ((f + k) / 6) * TAU, x = Math.round(cx + Math.cos(a) * 5), y = Math.round(cy + Math.sin(a) * 3)
    p.rect(x, y - 1, 1, 4, hex(0x2a2118), 3); for (const s of [-1, 1]) for (let j = 0; j < open; j++) p.rect(x + s * (j + 1), y - 1 - (j > 0 ? 1 : 0), 1, j > 1 ? 2 : 4, hex(c), 2)
  }
}

export const WOOD_CAST = {
  maud: { cloak: 0x9a5f3e, trim: 0x5a3a28, apron: 0xe9dfc6, head: 'brim', hat: 0xd9b968, skin: 0xd0a284, wide: 1 },
  hob: { cloak: 0x4c4a48, trim: 0x2e2622, apron: 0x6b5a48, head: 'cap', hat: 0x5a5148, skin: 0xa8805f, beard: 0x55504a, wide: 1 },
  crake: { cloak: 0x5b6472, trim: 0x352c26, head: 'hair', hair: 0x4a3426, skin: 0xc99a78, beard: 0x4a3426, wide: 2 },
  vey_abroad: { cloak: 0x3d6b5c, trim: 0xb8984a, head: 'brim', hat: 0x2b3d3a, skin: 0xd3b59a, beard: 0x24201f },
}
export const WOOD_PROPS = {
  oak: () => sheet(80, 96, [oak]), birch: () => sheet(56, 96, [birch]),
  bush: () => sheet(40, 36, [(p) => { crown(p, [[11, 23, 10], [28, 23, 10], [20, 16, 12], [20, 25, 10]], hex(0x3f6a2c), hex(0x93b043)); for (let k = 0; k < 9; k++) p.rect(Math.round(6 + R() * 26), Math.round(9 + R() * 20), 2, 2, hex(0xe7e0ee), 13) }]),
  brook: () => sheet(64, 256, [0, 1, 2, 3].map(brook), 0), millpond: () => sheet(112, 104, [pond(false, 0), pond(false, 1), pond(true, 0), pond(true, 1)], 0),
  sluice: () => sheet(40, 48, [sluice(false), sluice(true)]),
  footbridge: () => sheet(64, 40, [(p) => { for (let x = 0; x < 64; x++) for (let y = 5; y < 36; y++) p.put(x, y, shade(WOODEN, x % 8 === 0 ? 0.45 : 1 + ((x >> 3) % 3) * 0.1), x % 8 === 0 ? 1 : 3.5); for (const y of [2, 34]) { p.rect(0, y, 64, 3, shade(WOODEN, 1.35), 7); for (const x of [2, 30, 58]) p.rect(x, y - 2, 4, 6, shade(WOODEN, 0.85), 8) } }]),
  mill: () => sheet(128, 128, [mill]), millwheel: () => sheet(40, 80, [0, 1, 2, 3].map(wheel)),
  brambles: () => sheet(72, 48, [thorns(false), thorns(true)]), hives: () => sheet(64, 48, [hives]), stump: () => sheet(40, 40, [stump]),
  clamp: () => sheet(64, 72, [0, 1, 2].map(clampFire)), poppies: () => sheet(96, 48, [poppies(false), poppies(true)]), butterflies: () => sheet(48, 48, [0, 1, 2, 3, 4, 5].map(flutter)),
  signpost: () => sheet(32, 48, [(p) => { p.rect(14, 6, 4, 40, WOODEN, 4); p.rect(8, 10, 20, 8, shade(WOODEN, 1.35), 5); p.rect(28, 12, 2, 4, shade(WOODEN, 1.35), 5); p.rect(6, 21, 18, 6, shade(WOODEN, 1.15), 5); for (let k = 0; k < 4; k++) p.rect(11 + k * 4, 12, 2, 4, hex(0x3b2a1c), 6); p.rect(9, 23, 11, 1, hex(0x3b2a1c), 6) }]),
  moss: () => sheet(16, 16, [(p) => { for (let y = 3; y < 14; y++) for (let x = 1; x < 15; x++) if (Math.hypot(x - 7.5, (y - 8.5) * 1.3) + R() * 1.6 < 7) p.put(x, y, shade(hex(0x86ab3e), 0.7 + R() * 0.45), 4 + R() * 2) }]),
  honey: () => sheet(16, 16, [(p) => { for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) p.put(x, y, (x + (y >> 2) % 2 * 2) % 4 === 0 || y % 4 === 1 ? hex(0xb8741f) : hex(0xf4bd45), 4); p.rect(5, 13, 2, 3, hex(0xf7cc5e), 3) }]),
  billhook: () => sheet(16, 16, [(p) => { for (let k = 0; k < 7; k++) p.rect(2 + k, 13 - k, 2, 2, WOODEN, 3); for (let k = 0; k < 6; k++) p.rect(8 + k, 7 - k, 3, 3, hex(0xb9bfca), 4); p.rect(11, 1, 2, 2, hex(0xd8dde6), 4); p.rect(9, 2, 2, 2, hex(0xb9bfca), 4) }]),
  lamp_oil: () => sheet(16, 16, [(p) => { p.blob(7.5, 9.5, 5.4, 5.4, hex(0xe9b53c), 5); p.rect(6, 2, 4, 3, hex(0xcfe0dd), 3); p.rect(6, 1, 4, 2, hex(0x8a5f3a), 4); p.rect(4, 7, 1, 4, hex(0xfff2c0), 6) }]),
}
export const woodSheets = () => ({ ...Object.fromEntries(Object.entries(WOOD_CAST).map(([k, v]) => [k, character(v)])), ...Object.fromEntries(Object.entries(WOOD_PROPS).map(([k, f]) => [k, f()])) })
