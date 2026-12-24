// Characters, props and items, all drawn with the same few volumetric primitives.
import { Surface, rng, clamp, hex, shade, mix } from './paint.mjs'

const W = 32, H = 48
const R = rng(3)

function pen(s, ox, oy, flip) {
  const X = (x) => ox + (flip ? W - 1 - x : x)
  const put = (x, y, c, z, o = {}) => s.set(X(x), oy + y, c, z, { ...o, tx: flip ? -(o.tx ?? 0) : o.tx })
  return {
    put,
    rect: (x, y, w, h, c, z = 1, o) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c, z, o) },
    blob(cx, cy, rx, ry, c, z = 4, o) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
        if (d <= 1) put(x, y, shade(c, 0.8 + 0.28 * (1 - d) - (y - cy) / ry * 0.08), z * Math.sqrt(1 - d) + (o?.lift ?? 0), o)
      }
    },
    // Tapered cloth body with vertical folds.
    robe(cx, y0, y1, w0, w1, c, z = 5, folds = 3) {
      for (let y = y0; y <= y1; y++) {
        const t = (y - y0) / (y1 - y0), w = w0 + (w1 - w0) * t
        for (let x = Math.ceil(cx - w); x <= cx + w; x++) {
          const u = (x - cx) / w, f = Math.sin(u * Math.PI * folds) * t
          put(x, y, shade(c, 0.86 + f * 0.16 - t * 0.16), z * Math.sqrt(Math.max(0, 1 - u * u)) + f * 0.9, { ty: -0.12 })
        }
      }
    },
  }
}

/** One 32x48 pose. dir: down|left|up; step: 0 idle, 1 left foot, 2 right foot. */
function figure(s, ox, oy, k, dir, step, flip = false) {
  const p = pen(s, ox, oy, flip), side = dir === 'left', back = dir === 'up'
  const S = k.small ? 5 : 0, bob = step ? 1 : 0, y = S + bob, cx = 15.5
  const skin = hex(k.skin ?? 0xc79a7b), cloth = hex(k.cloak), trim = hex(k.trim ?? 0x2b2630), hair = hex(k.hair ?? 0x3a2b22)
  const w = k.wide ?? 0
  const boot = hex(0x241d1b)
  if (side) { p.rect(12 - (step === 1 ? 3 : 0), 43 - (step === 1 ? 1 : 0), 6, 4, boot, 2); p.rect(15 + (step === 2 ? 2 : 0), 43 - (step === 2 ? 1 : 0), 5, 4, boot, 2) }
  else { p.rect(10, 43 - (step === 1 ? 2 : 0), 5, 4, boot, 2); p.rect(17, 43 - (step === 2 ? 2 : 0), 5, 4, boot, 2) }
  p.robe(cx, 20 + y, 43, (side ? 5 : 7) + w, (side ? 7 : 9) + w, cloth)
  if (k.apron && !back) p.robe(side ? 12 : cx, 28 + y, 41, side ? 2 : 4, side ? 3 : 5.5, hex(k.apron), 6, 1)
  p.rect(side ? 11 - w : 9 - w, 30 + y, (side ? 10 : 14) + w * 2, 2, trim, 5.5)
  const swing = step === 1 ? 1 : step === 2 ? -1 : 0
  if (side) p.blob(15.5 - swing * 2, 27 + y, 2.8, 6.4, shade(cloth, 1.12), 7)
  else { p.blob(8 - w, 27 + y + swing, 2.7, 6.2, shade(cloth, 1.08), 6); p.blob(23 + w, 27 + y - swing, 2.7, 6.2, shade(cloth, 1.08), 6)
    p.blob(8 - w, 33 + y + swing, 1.8, 1.8, skin, 6); p.blob(23 + w, 33 + y - swing, 1.8, 1.8, skin, 6) }
  if (side) p.blob(14.5 - swing * 3, 33 + y, 1.8, 1.8, skin, 7)

  const hy = 14 + y, hx = side ? 14.5 : cx
  p.blob(hx, hy, side ? 5.6 : 6, 6.6, back ? hair : skin, 6)
  if (!back) {
    if (side) { p.rect(9, hy + 1, 1, 2, skin, 6); p.rect(11, hy, 1, 2, hex(0x16110f), 5) }
    else { p.rect(13, hy, 1, 2, hex(0x16110f), 5); p.rect(18, hy, 1, 2, hex(0x16110f), 5); p.rect(15, hy + 2, 2, 1, shade(skin, 0.75), 6.5) }
    if (k.beard) p.blob(side ? 12.5 : cx, hy + 5, side ? 3.4 : 4.6, 3.4, hex(k.beard), 6.5)
  }
  const head = k.head ?? 'hair'
  if (head === 'hair' && !back) for (let j = -7; j < -2; j++) for (let i = -6; i <= 6; i++) if ((i / 6.4) ** 2 + (j / 7) ** 2 <= 1) p.put(Math.round(hx + i), hy + j, shade(hair, 0.9 + R() * 0.2), 6)
  if (head === 'hair' && side) p.blob(17.5, hy - 0.5, 3, 5.5, hair, 5)
  if (head === 'hood' || head === 'veil') {
    const c = hex(k.hat ?? k.cloak)
    for (let j = -9; j <= 8; j++) for (let i = -9; i <= 9; i++) {
      const d = (i / 7.8) ** 2 + (j / 8.6) ** 2
      if (d > 1) continue
      const open = !back && (side ? (i + 3.6) ** 2 / 16 + (j - 1) ** 2 / 26 < 1 : i ** 2 / 19 + (j - 1.5) ** 2 / 25 < 1)
      if (open) { if (head === 'veil' && j < -2) p.put(Math.round(hx + i), hy + j, hex(0xd6d2c6), 6); else if (head === 'hood' && j < -1) p.put(Math.round(hx + i), hy + j, shade(skin, 0.35), 3); continue }
      p.put(Math.round(hx + i), hy + j, shade(c, 0.85 + 0.3 * (1 - d)), 7 * Math.sqrt(1 - d) + 1)
    }
  }
  if (head === 'brim') { const c = hex(k.hat); p.blob(hx, hy - 4, side ? 10 : 10.5, 2.6, c, 4, { lift: 3 }); p.blob(hx, hy - 7, 5.4, 4, shade(c, 1.1), 5, { lift: 3 }); p.rect(Math.round(hx - 5), hy - 5, 11, 1, trim, 8) }
  if (head === 'kettle') { const c = hex(k.hat); p.blob(hx, hy - 6, 6.4, 5, c, 7, { lift: 2 }); p.blob(hx, hy - 3, 9.4, 2, shade(c, 0.85), 4, { lift: 3 }) }
  if (head === 'cap') { const c = hex(k.hat); p.blob(hx, hy - 5, 7, 3.6, c, 5, { lift: 2 }); if (!back) p.blob(side ? 9 : hx, hy - 3, side ? 3.5 : 5, 1.4, shade(c, 0.7), 3, { lift: 3 }) }
  if (k.spear && !back) { p.rect(26, 2, 1, 44, hex(0x6a4d35), 3); p.rect(25, 0, 3, 6, hex(0xaeb4c2), 4) }
  if (k.lantern) {
    const lx = side ? 6 : 24, ly = 31 + y - (side ? 0 : swing)
    if (!back || true) { p.rect(lx, ly - 2, 4, 1, hex(0x8b7440), 6); p.rect(lx - 1, ly - 1, 6, 1, hex(0x5a4a2c), 6); p.rect(lx, ly, 4, 5, hex(0xffe39a), 4); p.rect(lx - 1, ly, 1, 5, hex(0x5a4a2c), 6); p.rect(lx + 4, ly, 1, 5, hex(0x5a4a2c), 6); p.rect(lx - 1, ly + 5, 6, 1, hex(0x5a4a2c), 6) }
  }
}

/** Sheet: rows down,left,right,up; columns idle, step, idle, step. */
export function character(k) {
  const s = new Surface(W * 4, H * 4)
  ;[['down'], ['left'], ['left', true], ['up']].forEach(([dir, flip], r) => [0, 1, 0, 2].forEach((st, c) => {
    const cell = new Surface(W, H); figure(cell, 0, 0, k, dir, st, flip); cell.outline(0.5); s.blit(cell, c * W, r * H)
  }))
  return s
}

/** Frames side by side. `rim` darkens the outline; 0 leaves it alone. */
export const sheet = (w, h, frames, rim = 0.5) => { const s = new Surface(w * frames.length, h); frames.forEach((f, i) => { const c = new Surface(w, h); f(pen(c, 0, 0, false), c); if (rim) c.outline(rim); s.blit(c, i * w, 0) }); return s }
const IRON = hex(0x565b69), WOOD = hex(0x6d5038), STONE = hex(0x7b7e89), GOLD = hex(0xc9a24e)

function lamp(glass, flame) {
  return (p) => {
    p.blob(15.5, 60, 6, 3, IRON, 3); p.rect(14, 24, 4, 36, IRON, 3); p.rect(15, 24, 2, 36, shade(IRON, 1.25), 4); p.rect(12, 40, 8, 2, shade(IRON, 0.8), 4)
    p.rect(9, 22, 14, 2, shade(IRON, 0.9), 4)
    for (let j = 0; j < 13; j++) { const w = 4 + j * -0.12; for (let i = -Math.round(5 - j * 0.12); i <= 5 - j * 0.12; i++) p.put(15.5 + i + 0.5, 21 - j, Math.abs(i) >= 4 || i === 0 && !flame ? IRON : glass, w) }
    if (flame) p.blob(15.5 + flame, 15.5, 2, 4, hex(0xfffbe0), 3)
    p.rect(8, 7, 16, 2, IRON, 5); p.blob(15.5, 6, 5, 3.4, shade(IRON, 1.1), 5)
  }
}
export const PROPS = {
  street_lamp: () => sheet(32, 64, [lamp(hex(0x27303c)), lamp(hex(0xffc765), 0.3), lamp(hex(0xffb54d), -0.4)]),
  well: () => sheet(48, 56, [(p) => {
    p.blob(23.5, 41, 20, 12, STONE, 9); p.blob(23.5, 36, 15, 7, hex(0x07090e), 1)
    for (let i = 0; i < 9; i++) p.rect(5 + i * 4.4, 46 - Math.abs(4 - i), 1, 5, shade(STONE, 0.4), 4)
    p.rect(6, 10, 3, 30, WOOD, 5); p.rect(38, 10, 3, 30, WOOD, 5); p.rect(7, 18, 33, 2, shade(WOOD, 1.2), 5); p.rect(23, 20, 1, 13, hex(0xa08e68), 4)
    for (let j = 0; j < 11; j++) p.rect(23 - 7 - j * 1.4, 2 + j, 15 + j * 2.8, 1, shade(hex(0x4b4553), j % 4 === 3 ? 0.55 : 1), 5 + j * 0.3, { ty: -0.35 })
  }]),
  barrels: () => sheet(32, 40, [(p) => {
    const b = (cx, cy) => { for (let y = -9; y <= 9; y++) { const w = 7.2 - (y * y) / 45; for (let x = -Math.floor(w); x <= w; x++) p.put(cx + x, cy + y, Math.abs(y) === 5 ? IRON : shade(WOOD, x % 3 === 0 ? 0.65 : 1), 6 * Math.sqrt(1 - (x / (w + 1)) ** 2)) } p.blob(cx, cy - 9, 6, 2.4, shade(WOOD, 1.25), 1, { lift: 6 }) }
    b(20, 16); b(10, 26); b(23, 29)
  }]),
  crates: () => sheet(32, 40, [(p) => {
    const b = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const top = j < 5, e = i < 2 || i > w - 3 || j === 5 || j === 6 || j > h - 3; p.put(x + i, y + j, shade(WOOD, top ? 1.3 : e ? 1.05 : 0.7 + (i % 4 === 0 ? -0.2 : 0)), e ? 6 : 4.5, { ty: top ? 0.4 : -0.4 }) } }
    b(8, 3, 16, 18); b(2, 17, 15, 20); b(17, 19, 13, 18)
  }]),
  grave: () => sheet(32, 40, [(p) => stone(p, 0), (p) => stone(p, 1)]),
  notice_board: () => sheet(32, 48, [(p) => { p.rect(5, 8, 3, 38, WOOD, 3); p.rect(24, 8, 3, 38, WOOD, 3); p.rect(3, 10, 26, 18, shade(WOOD, 0.8), 3); p.rect(2, 7, 28, 3, shade(WOOD, 1.2), 5); p.rect(6, 13, 8, 11, hex(0xcfc3a0), 4); p.rect(16, 12, 9, 7, hex(0xb9ab86), 4); p.rect(17, 21, 6, 6, hex(0xc9b98e), 4); for (let i = 0; i < 4; i++) p.rect(7, 15 + i * 2, 6, 1, hex(0x54493a), 4) }]),
  statue: () => sheet(32, 64, [(p) => { p.rect(4, 50, 24, 12, shade(STONE, 0.8), 5); p.rect(6, 47, 20, 3, shade(STONE, 1.1), 6); p.robe(15.5, 20, 47, 6, 9, STONE, 6); p.blob(15.5, 14, 5.4, 6.4, shade(STONE, 1.08), 6); p.blob(8, 28, 3, 7, STONE, 6); p.blob(23, 28, 3, 7, STONE, 6); p.rect(11, 32, 10, 3, shade(STONE, 1.1), 7); p.rect(15, 24, 2, 24, shade(STONE, 1.2), 8) }]),
  cart: () => sheet(56, 44, [(p) => { p.rect(6, 14, 38, 16, WOOD, 5, { ty: -0.3 }); for (let i = 0; i < 6; i++) p.rect(6 + i * 7, 14, 1, 16, shade(WOOD, 0.5), 3); p.rect(4, 11, 42, 3, shade(WOOD, 1.3), 6); p.rect(44, 24, 12, 2, WOOD, 3); for (const cx of [14, 36]) { for (let a = 0; a < 6.3; a += 0.04) for (const r of [8, 9]) p.put(cx + Math.cos(a) * r, 33 + Math.sin(a) * r, shade(WOOD, 0.8), 6); for (let a = 0; a < 6.3; a += 1.047) for (let r = 0; r < 8; r++) p.put(cx + Math.cos(a) * r, 33 + Math.sin(a) * r, WOOD, 5) } p.blob(18, 10, 9, 6, hex(0x81744f), 5); p.blob(32, 9, 8, 6, hex(0x74683f), 5) }]),
  iron_gate: () => sheet(64, 56, [(p) => gate(p, false), (p) => gate(p, true)]),
  cellar_door: () => sheet(32, 32, [(p) => hatch(p, false), (p) => hatch(p, true)]),
  bread: () => sheet(16, 16, [(p) => { p.blob(7.5, 9, 6.6, 4.4, hex(0xb87b3e), 5); for (const x of [4, 7, 10]) p.rect(x, 6, 1, 4, hex(0xe3b877), 5) }]),
  ledger_page: () => sheet(16, 16, [(p) => { p.rect(3, 2, 10, 12, hex(0xd9cba2), 2); p.rect(11, 2, 2, 3, hex(0x9b8b62), 1); for (let i = 0; i < 4; i++) p.rect(5, 5 + i * 2, 6 - i % 2 * 2, 1, hex(0x5b2f26), 2) }]),
  silver: () => sheet(16, 16, [(p) => { p.blob(7.5, 9.5, 5.8, 5, hex(0x7a5636), 5); p.rect(5, 3, 6, 3, hex(0x94693f), 4); p.rect(5, 5, 6, 1, hex(0xc9a24e), 5); p.blob(12, 13, 2.4, 2, hex(0xd6dae4), 3) }]),
  cellar_key: () => sheet(16, 16, [(p) => { p.blob(4.5, 8, 3.6, 3.6, GOLD, 3); p.rect(4, 7, 2, 2, hex(0x15110a), 0); p.rect(8, 7, 7, 2, GOLD, 3); p.rect(11, 9, 1, 2, GOLD, 3); p.rect(13, 9, 2, 3, GOLD, 3) }]),
}
function stone(p, open) {
  for (let y = 4; y < 27; y++) for (let x = 8; x < 24; x++) if (y > 11 || Math.hypot(x - 15.5, y - 12) < 8) p.put(x, y, shade(STONE, 0.75 + R() * 0.2), 4 - Math.abs(x - 15.5) * 0.15, { ty: -0.4 })
  p.rect(15, 8, 2, 10, shade(STONE, 0.4), 2); p.rect(12, 11, 8, 2, shade(STONE, 0.4), 2)
  p.blob(15.5, 32, 11, 5.6, open ? hex(0x6b5138) : hex(0x434a38), 4)
}
function gate(p, open) {
  for (const x of [0, 54]) { p.rect(x, 8, 10, 46, STONE, 6, { ty: -0.3 }); for (let j = 0; j < 5; j++) p.rect(x, 16 + j * 9, 10, 1, shade(STONE, 0.4), 2); p.rect(x, 5, 10, 4, shade(STONE, 1.2), 7) }
  if (open) { for (const x of [10, 52]) p.rect(x, 12, 2, 40, IRON, 5); return }
  for (let x = 12; x < 54; x += 5) { p.rect(x, 10 + Math.abs(32 - x) * 0.2, 2, 42 - Math.abs(32 - x) * 0.2, IRON, 4) }
  p.rect(10, 20, 44, 2, IRON, 5); p.rect(10, 46, 44, 2, IRON, 5); p.blob(32, 32, 4, 4, GOLD, 5)
}
function hatch(p, open) {
  p.rect(2, 3, 28, 26, STONE, 5); if (open) { for (let j = 0; j < 22; j++) p.rect(5, 5 + j, 22, 1, shade(hex(0x4a3f38), j % 5 === 0 ? 0.9 : 0.35 - j * 0.01), 5 - j * 0.3); return }
  for (let x = 5; x < 27; x++) for (let y = 5; y < 27; y++) p.put(x, y, shade(WOOD, x % 5 === 0 ? 0.45 : 0.9), x % 5 === 0 ? 3 : 5)
  p.rect(5, 9, 22, 2, IRON, 6); p.rect(5, 21, 22, 2, IRON, 6); p.rect(19, 14, 4, 4, GOLD, 7)
}

export const CAST = {
  player: { cloak: 0x4a4f63, trim: 0x2a2320, head: 'hood', hat: 0x3c4156, lantern: true, skin: 0xc79a7b },
  brandt: { cloak: 0x6a3036, trim: 0xb39a56, head: 'kettle', hat: 0x9aa1b0, beard: 0x5b4231, spear: true, wide: 1 },
  tobias: { cloak: 0x70583e, trim: 0x33251c, apron: 0xb9ad93, head: 'hair', hair: 0x8a6f58, beard: 0x8a6f58, wide: 2 },
  pip: { cloak: 0x5d6a4b, trim: 0x33261e, head: 'cap', hat: 0x7c6248, small: true },
  agnes: { cloak: 0x23242d, trim: 0xd6d2c6, head: 'veil', hat: 0x1d1e27, skin: 0xd3ad93 },
  vey: { cloak: 0x2f4a48, trim: 0x8d7434, head: 'brim', hat: 0x1f2a2c, skin: 0xc7ab92, beard: 0x24201f },
  osric: { cloak: 0x7a6a55, trim: 0x3a2c24, head: 'hair', hair: 0xb9b2a4, beard: 0xb9b2a4 },
}
