// Tiny software painter: every surface carries colour, alpha, height and a normal tilt,
// so the colour sheet and its normal map always come from the same drawing.
import { PNG } from 'pngjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
export const shade = (c, k) => c.map((v) => clamp(v * k, 0, 255))
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

export class Surface {
  constructor(w, h) {
    this.w = w; this.h = h
    this.rgb = new Float32Array(w * h * 3)
    this.a = new Float32Array(w * h)
    this.z = new Float32Array(w * h)      // height in pixels
    this.tx = new Float32Array(w * h)     // normal tilt, +x right
    this.ty = new Float32Array(w * h)     // normal tilt, +y up (north)
    this.e = new Float32Array(w * h)      // elevation channel 0..1
  }
  set(x, y, c, z = 0, o = {}) {
    x |= 0; y |= 0
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = y * this.w + x
    this.rgb.set(c, i * 3)
    this.a[i] = 1; this.z[i] = z
    this.tx[i] = o.tx ?? 0; this.ty[i] = o.ty ?? 0; this.e[i] = o.e ?? 0
  }
  fill(x0, y0, w, h, fn) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = fn(x, y)
      if (p) this.set(x0 + x, y0 + y, p.c, p.z ?? 0, p)
    }
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = y * src.w + x
      if (!src.a[i]) continue
      const X = dx + x, Y = dy + y
      if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue
      const j = Y * this.w + X
      for (let k = 0; k < 3; k++) this.rgb[j * 3 + k] = src.rgb[i * 3 + k]
      for (const f of ['a', 'z', 'tx', 'ty', 'e']) this[f][j] = src[f][i]
    }
  }
  /** Dark one-pixel rim just inside the silhouette; keeps sprites readable at night. */
  outline(k = 0.45) {
    const hit = []
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.a[y * this.w + x]) continue
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const X = x + dx, Y = y + dy
        return X < 0 || Y < 0 || X >= this.w || Y >= this.h || !this.a[Y * this.w + X]
      })
      if (open) hit.push(y * this.w + x)
    }
    for (const i of hit) for (let k2 = 0; k2 < 3; k2++) this.rgb[i * 3 + k2] *= k
  }
  /** Encode for three-flatland: R=nx G=ny(up) B=elevation A=alpha. */
  normals(strength = 1, wrap = false) {
    const out = new Surface(this.w, this.h)
    const at = (x, y, i) => {
      if (wrap) { x = (x + this.w) % this.w; y = (y + this.h) % this.h }
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this.z[i] - 1
      const j = y * this.w + x
      return this.a[j] ? this.z[j] : this.z[i] - 1.5
    }
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x
      const dx = (at(x + 1, y, i) - at(x - 1, y, i)) / 2
      const dy = (at(x, y + 1, i) - at(x, y - 1, i)) / 2
      let nx = -dx * strength + this.tx[i], ny = dy * strength + this.ty[i], nz = 1
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l
      out.rgb.set([(nx * 0.5 + 0.5) * 255, (ny * 0.5 + 0.5) * 255, this.e[i] * 255], i * 3)
      out.a[i] = this.a[i]
    }
    return out
  }
  save(path) {
    const png = new PNG({ width: this.w, height: this.h })
    for (let i = 0; i < this.w * this.h; i++) {
      for (let k = 0; k < 3; k++) png.data[i * 4 + k] = Math.round(clamp(this.rgb[i * 3 + k], 0, 255))
      png.data[i * 4 + 3] = this.a[i] ? 255 : 0
    }
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, PNG.sync.write(png))
  }
}
