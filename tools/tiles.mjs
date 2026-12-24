// Tileset for the ward: 8 columns of 32px tiles. Tile ids are listed in TILE below.
import { Surface, rng, clamp, smooth, hex, shade, mix } from './paint.mjs'

export const TILE = {
  cobble: 0,      // 4x4 block: 0-3, 8-11, 16-19, 24-27
  roof: 4,        // 4x4 block: 4-7, 12-15, 20-23, 28-31
  earth: 32,      // 4x4 block: 32-35, 40-43, 48-51, 56-59
  stoneTop: 36, stoneBase: 44,            // 4 wide
  timberTop: 52, timberBase: 60,          // 4 wide
  water: 64,      // 64-67 animation frames
  plank: 68, windowDark: 69, windowLit: 70, door: 71,
  edgeN: 72, edgeS: 73, edgeW: 74, edgeE: 75, edgeNW: 76, edgeNE: 77, edgeSW: 78, edgeSE: 79,
  quayN: 80, quayS: 81, fence: 82, fenceV: 83, drain: 84, puddle: 85, chimney: 86, moss: 87,
}

function block(size, fn) { const s = new Surface(size, size); s.fill(0, 0, size, size, fn); return s }

function cobbles() {
  const N = 128, R = rng(7), rows = 13, cols = 10, pts = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pts.push({
    x: ((c + (r % 2 ? 0.5 : 0) + (R() - 0.5) * 0.42) * N) / cols,
    y: ((r + 0.5 + (R() - 0.5) * 0.36) * N) / rows,
    k: 0.72 + R() * 0.5, warm: R(), lift: R() * 1.2, ax: (R() - 0.5) * 0.35, ay: (R() - 0.5) * 0.35,
  })
  const d = (a, b) => { let v = Math.abs(a - b); return v > N / 2 ? N - v : v }
  const grain = Array.from({ length: N * N }, () => R())
  return block(N, (x, y) => {
    let f1 = 1e9, f2 = 1e9, p = null
    for (const q of pts) {
      const v = Math.hypot(d(x, q.x) * 0.88, d(y, q.y) * 1.08)
      if (v < f1) { f2 = f1; f1 = v; p = q } else if (v < f2) f2 = v
    }
    const edge = f2 - f1, stone = smooth(0.6, 3.4, edge), g = grain[y * N + x]
    const base = mix(hex(0x6f7686), hex(0x85796c), p.warm * 0.75)
    const c = mix(hex(0x1d2028), shade(base, p.k * (0.92 + g * 0.16)), smooth(0.3, 2, edge))
    return { c, z: stone * (2.6 + p.lift) + clamp(edge / 9) * 1.3 + g * 0.35, tx: p.ax * stone, ty: p.ay * stone }
  })
}
function slates() {
  const N = 128, R = rng(21), rh = 8, cw = 128 / 12
  const tone = Array.from({ length: 16 * 12 }, () => R())
  return block(N, (x, y) => {
    const r = Math.floor(y / rh), fy = y % rh
    const X = (x + (r % 2 ? cw / 2 : 0)) % N, c = Math.floor(X / cw) % 12, fx = X - c * cw
    const t = tone[r * 12 + c], gap = fx < 1 || fy === rh - 1
    const col = shade(mix(hex(0x454b60), hex(0x5b4a58), t), 0.8 + t * 0.45)
    return { c: gap ? hex(0x1a1c26) : col, z: gap ? 0 : 1.2 + fy * 0.32 + t * 0.6, e: 0.45, tx: (t - 0.5) * 0.3 }
  })
}
function earth() {
  const N = 128, R = rng(5), n = Array.from({ length: 32 * 32 }, () => R()), g = Array.from({ length: N * N }, () => R())
  const s = (x, y, f) => {
    const u = x * f, v = y * f, i = Math.floor(u), j = Math.floor(v), m = 128 * f
    const a = (I, J) => n[((J % m) * 32 + (I % m)) % 1024], tx = smooth(0, 1, u - i), ty = smooth(0, 1, v - j)
    return (a(i, j) * (1 - tx) + a(i + 1, j) * tx) * (1 - ty) + (a(i, j + 1) * (1 - tx) + a(i + 1, j + 1) * tx) * ty
  }
  return block(N, (x, y) => {
    const h = s(x, y, 1 / 16) * 0.6 + s(x, y, 1 / 8) * 0.4, q = g[y * N + x], tuft = q > 0.9
    return { c: shade(mix(hex(0x4a4034), hex(0x47553f), smooth(0.4, 0.62, h)), 0.8 + q * 0.3 + (tuft ? 0.25 : 0)), z: h * 6 + (tuft ? 1.4 : q * 0.5) }
  })
}
const FACE = { ty: -0.75, e: 0.1 }
function stoneWall(top) {
  const s = new Surface(128, 32), R = rng(top ? 31 : 32), rh = 8, tone = Array.from({ length: 64 }, () => R())
  s.fill(0, 0, 128, 32, (x, y) => {
    const r = Math.floor(y / rh), cw = 16, X = (x + (r % 2) * 8) % 128, c = Math.floor(X / cw), t = tone[r * 8 + c]
    const gap = X % cw === 0 || y % rh === rh - 1
    let k = 0.72 + t * 0.4
    if (!top && y > 26) k *= 0.6
    if (top && y < 3) k *= 0.45
    return { c: shade(gap ? hex(0x26272e) : mix(hex(0x737784), hex(0x7d7265), t), k), z: gap ? 0 : 1.6 + R() * 0.5, ...FACE }
  })
  return s
}
function timberWall(top) {
  const s = new Surface(128, 32), R = rng(41)
  s.fill(0, 0, 128, 32, (x, y) => {
    const fx = x % 32, brace = Math.abs((Math.floor(x / 32) % 2 ? fx : 31 - fx) - (top ? 31 - y : y)) < 2.4 && top
    const beam = fx < 4 || (top ? y < 4 || y > 27 : y < 3) || brace
    if (!top && y > 22) return { c: shade(hex(0x5e626d), 0.7 + ((x >> 3) + (y >> 2)) % 3 * 0.12), z: (x % 8 === 0 || y % 5 === 0) ? 0 : 1.5, ...FACE }
    return beam ? { c: shade(hex(0x4c3a2e), 0.85 + R() * 0.3), z: 2.4, ...FACE }
      : { c: shade(hex(0xa39679), 0.72 + R() * 0.12), z: 0.5 + R() * 0.4, ...FACE }
  })
  return s
}
const at = (id) => [(id % 8) * 32, Math.floor(id / 8) * 32]

export function tileset() {
  const s = new Surface(256, 352), R = rng(99), T = TILE
  // Normals of seamless blocks are computed per block with wrapping, so tiles join without seams.
  const n = new Surface(256, 352)
  const put = (id, b, k = 0.8, wrap = false) => { const [x, y] = at(id); s.blit(b, x, y); n.blit(b.normals(k, wrap), x, y) }
  put(T.cobble, cobbles(), 0.75, true); put(T.roof, slates(), 0.7, true); put(T.earth, earth(), 0.6, true)
  put(T.stoneTop, stoneWall(true)); put(T.stoneBase, stoneWall(false))
  put(T.timberTop, timberWall(true)); put(T.timberBase, timberWall(false))
  const tile = (id, fn, k) => put(id, block(32, fn), k)

  const TAU = Math.PI * 2
  for (let f = 0; f < 4; f++) tile(T.water + f, (x, y) => {
    const p = (f / 4) * TAU, u = (x / 32) * TAU, v = (y / 32) * TAU
    const h = Math.sin(u + v * 2 + p) + Math.sin(u * 2 - v + p) * 0.7 + Math.sin(v * 3 + p) * 0.5
    return { c: shade(mix(hex(0x141d28), hex(0x2b4150), smooth(0.4, 2, h)), 1), z: h * 1.6 }
  }, 0.8)
  tile(T.plank, (x, y) => { const b = y % 8, gap = b === 0; return { c: gap ? hex(0x15110f) : shade(hex(0x6b523c), 0.75 + ((y >> 3) % 3) * 0.12 + R() * 0.12), z: gap ? 0 : 2 + Math.sin(b / 8 * Math.PI) } })
  const win = (lit) => (x, y) => {
    const f = x >= 7 && x < 25 && y >= 5 && y < 27
    if (!f) return null
    const frame = x < 10 || x > 21 || y < 8 || y > 23 || x === 15 || x === 16 || y === 15
    if (frame) return { c: hex(0x3a2c24), z: 2.5, ...FACE }
    return { c: lit ? shade(hex(0xffc36b), 0.85 + ((x + y) % 5 === 0 ? 0.15 : 0)) : shade(hex(0x20293a), 1 + ((x - y) % 9 === 0 ? 0.9 : 0)), z: 0.4, ...FACE }
  }
  tile(T.windowDark, win(false)); tile(T.windowLit, win(true))
  tile(T.door, (x, y) => {
    const arch = Math.hypot(x - 15.5, Math.min(0, y - 11)) < 11 && y >= 0
    if (!arch) return null
    const rim = Math.hypot(x - 15.5, Math.min(0, y - 11)) > 8.6
    if (rim) return { c: hex(0x7c7a7c), z: 2.4, ...FACE }
    if (x === 21 && y > 16 && y < 20) return { c: hex(0xc9a24e), z: 3, ...FACE }
    return { c: shade(hex(0x54382a), x % 4 === 0 ? 0.45 : 0.9 + R() * 0.15), z: x % 4 === 0 ? 0 : 1.4, ...FACE }
  })
  // Roof rims: a lighter ridge that catches the lantern and separates roof from street.
  const rim = (n0, s0, w0, e0) => (x, y) => {
    const d = Math.min(n0 ? y : 99, s0 ? 31 - y : 99, w0 ? x : 99, e0 ? 31 - x : 99)
    if (d > 4) return null
    const onY = Math.min(n0 ? y : 99, s0 ? 31 - y : 99) <= Math.min(w0 ? x : 99, e0 ? 31 - x : 99)
    const seam = (onY ? x : y) % 8 === 0
    return { c: d === 0 || d === 4 ? hex(0x14151c) : shade(hex(0x6a6472), seam ? 0.5 : 0.85), z: d === 4 ? 0 : 2 + Math.sin(d / 4 * Math.PI) * 1.6, e: 0.4,
      ty: onY ? (n0 && y < 5 ? 0.5 : -0.5) : 0, tx: onY ? 0 : (w0 && x < 5 ? -0.5 : 0.5) }
  }
  tile(T.edgeN, rim(1, 0, 0, 0)); tile(T.edgeS, rim(0, 1, 0, 0)); tile(T.edgeW, rim(0, 0, 1, 0)); tile(T.edgeE, rim(0, 0, 0, 1))
  tile(T.edgeNW, rim(1, 0, 1, 0)); tile(T.edgeNE, rim(1, 0, 0, 1)); tile(T.edgeSW, rim(0, 1, 1, 0)); tile(T.edgeSE, rim(0, 1, 0, 1))
  const quay = (south) => (x, y) => {
    const d = south ? 31 - y : y
    if (d > 9) return null
    if (d > 6) return { c: hex(0x101218), z: 0, ty: south ? 0.6 : -0.6 }
    return { c: x % 16 === 0 ? hex(0x20222a) : shade(hex(0x7a7d88), 0.75 + R() * 0.15), z: x % 16 === 0 ? 0 : 3 + (d < 1 || d > 5 ? -1.4 : 0) }
  }
  tile(T.quayN, quay(false)); tile(T.quayS, quay(true))
  const iron = (z) => ({ c: shade(hex(0x4d515e), 0.8 + R() * 0.3), z, ty: -0.4 })
  tile(T.fence, (x, y) => { const post = x % 8 >= 3 && x % 8 <= 4; return (post && y > 1) || (y >= 7 && y <= 8) || (y >= 25 && y <= 26) || (x % 8 >= 2 && x % 8 <= 5 && y === 4) ? iron(post ? 3 : 2) : null })
  tile(T.fenceV, (x) => (x >= 14 && x <= 17 ? iron(3) : null))
  tile(T.drain, (x, y) => { const r = Math.hypot(x - 15.5, y - 15.5); return r > 10 ? null : { c: r > 8 || x % 4 < 2 ? hex(0x55575f) : hex(0x07080b), z: r > 8 || x % 4 < 2 ? 2 : 0 } })
  tile(T.puddle, (x, y) => { const r = Math.hypot((x - 16) / 13, (y - 17) / 8.5) + Math.sin(x * 0.7) * 0.06; return r > 1 ? null : { c: shade(hex(0x2c3c4e), 0.9 + (1 - r) * 0.4), z: Math.sin(r * 14) * 0.7 } }, 0.8)
  tile(T.chimney, (x, y) => { if (x < 8 || x > 23 || y < 6 || y > 25) return null; const hole = x > 11 && x < 20 && y > 9 && y < 18; return hole ? { c: hex(0x08080b), z: 0 } : { c: shade(hex(0x7b5a4e), (y % 5 === 0 || (x + (y / 5 | 0) * 3) % 7 === 0) ? 0.5 : 0.95), z: 5, ty: y > 20 ? -0.8 : 0, e: 0.3 } })
  tile(T.moss, (x, y) => { const v = Math.sin(x * 0.9 + 2) + Math.cos(y * 0.8) + Math.sin((x + y) * 0.45) + R() * 0.9; return v > 1.75 ? { c: shade(hex(0x48603f), 0.7 + R() * 0.4), z: 2 + R() * 1.5 } : null })
  return { color: s, normal: n }
}
