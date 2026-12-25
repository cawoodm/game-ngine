// Writes the first draft of the wood as Tiled JSON. Like seed-map.mjs, it refuses to replace a map without --force.
import { existsSync, writeFileSync } from 'node:fs'
import { rng } from './paint.mjs'
import { WOOD as T } from './wood.mjs'

const dir = 'content/maps/bright-wood', W = 36, H = 32, S = 32
if (existsSync(`${dir}/map.tmj`) && !process.argv.includes('--force')) {
  console.error('map.tmj already exists; edit it in Tiled, or pass --force to start over.')
  process.exit(1)
}
const R = rng(12)
const i = (x, y) => y * W + x, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H
const each = (f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f(x, y) }
const block4 = (base, x, y) => base + (y % 4) * 8 + (x % 4)

// Carve clearings and ways out of solid forest.
const open = new Set(), path = new Set()
const glade = (cx, cy, rx, ry) => each((x, y) => { const a = Math.atan2(y - cy, x - cx); if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 + 0.13 * Math.sin(a * 3 + cx) + 0.08 * Math.sin(a * 5 + cy)) open.add(i(x, y)) })
const way = (points, wide = 1, dirt = true) => points.slice(1).forEach(([bx, by], n) => {
  const [ax, ay] = points[n], steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(ax + ((bx - ax) * s) / steps), y = Math.round(ay + ((by - ay) * s) / steps)
    for (let b = -wide; b <= wide + 1; b++) for (let a = -wide; a <= wide + 1; a++) if (inside(x + a, y + b)) open.add(i(x + a, y + b))
    if (dirt) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (inside(x + a, y + b)) path.add(i(x + a, y + b))
  }
})
glade(5, 27, 4, 2.6); glade(8, 19, 5, 3.4); glade(5.5, 11, 3.6, 3); glade(17, 21.5, 8, 4.6); glade(29.5, 24.5, 4.4, 3.6); glade(19, 8, 10, 4.6)
way([[0, 27], [5, 27], [8, 25], [9, 21], [13, 22], [19, 21], [24, 21], [28, 24]])
way([[9, 19], [6, 16], [5, 12]], 0, false)
way([[13, 21], [13, 17]]); way([[12, 11], [14, 9], [18, 9]])
// The way up: exactly two tiles wide, so that the brambles close it.
for (let y = 11; y <= 17; y++) for (let x = 9; x <= 17; x++) { if (x === 12 || x === 13) { open.add(i(x, y)); path.add(i(x, y)) } else if (y >= 13 && y <= 15) { open.delete(i(x, y)); path.delete(i(x, y)) } }
for (let y = 12; y <= 16; y++) for (let x = 18; x <= 26; x++) if (y < 16 && y > 12) open.delete(i(x, y)) // trees between dam and mill
for (let y = 13; y < 30; y++) open.add(i(20, y))
for (let x = 0; x < W; x++) for (const y of [0, 1, 2, 30, 31]) { open.delete(i(x, y)); path.delete(i(x, y)) }
for (let y = 0; y < H; y++) for (const x of [0, 34, 35]) if (!(x === 0 && y >= 26 && y <= 28)) open.delete(i(x, y))
// Two trees deep, or tidy() would open a way round the brambles.
for (let y = 3; y <= 16; y++) for (const x of [9, 10]) { open.delete(i(x, y)); path.delete(i(x, y)) }
// Lone trees one tile deep would show no crown; open them up.
function tidy() {
  for (let again = true; again;) { again = false; each((x, y) => { const o = (a, b) => open.has(i(x + a, y + b)); if (inside(x, y - 1) && inside(x, y + 1) && !o(0, 0) && ((o(0, -1) && o(0, 1)) || (o(-1, 0) && o(1, 0)))) { open.add(i(x, y)); again = true } }) }
}
tidy()
for (const c of path) if (!open.has(c)) path.delete(c)

let id = 1
const obj = (type, x, y, o = {}) => {
  const { name = '', w = 1, h = 1, props = {} } = o
  return { id: id++, name, type, x: x * S, y: y * S, width: w * S, height: h * S, rotation: 0, visible: true,
    ...(Object.keys(props).length && { properties: Object.entries(props).map(([k, value]) => ({ name: k, type: 'string', value })) }) }
}
const entities = [
  obj('player', 2, 27, { props: { state: 'day', facing: 'right' } }), obj('signpost', 8, 23),
  obj('hob', 8, 19, { props: { facing: 'right' } }), obj('clamp', 5, 18, { w: 2 }), obj('stump', 5, 10),
  obj('maud', 24, 20), obj('mill', 22, 17, { w: 4, h: 2 }), obj('millwheel', 21, 18), obj('footbridge', 19, 21, { w: 3, h: 1 }),
  obj('brook', 20, 13, { name: 'brook_upper', h: 8 }), obj('brook', 20, 22, { name: 'brook_lower', h: 8 }),
  obj('millpond', 19, 9, { w: 3, h: 3 }), obj('sluice', 20, 12),
  obj('crake', 18, 11, { props: { facing: 'left' } }), obj('vey_abroad', 18, 11, { props: { facing: 'left' } }),
  obj('poppies', 23, 7, { name: 'poppies_1', w: 3 }), obj('poppies', 24, 9, { name: 'poppies_2', w: 3 }), obj('poppies', 14, 6, { name: 'poppies_3', w: 3 }),
  obj('brambles', 12, 14, { w: 2 }), obj('hives', 30, 23, { w: 2 }),
  obj('butterflies', 27, 25, { name: 'butterflies_1' }), obj('butterflies', 14, 24, { name: 'butterflies_2' }), obj('butterflies', 21, 6, { name: 'butterflies_3' }),
]
for (let y = 17; y <= 18; y++) for (let x = 20; x <= 26; x++) open.add(i(x, y))
tidy()
const taken = new Set()
for (const o of entities) for (let y = o.y / S - 1; y <= (o.y + o.height) / S; y++) for (let x = o.x / S - 1; x <= (o.x + o.width) / S; x++) taken.add(i(x, y))
const count = {}
const plant = (type, x, y) => entities.push(obj(type, x, y, { name: `${type}_${(count[type] = (count[type] ?? 0) + 1)}` }))
const lone = (x, y) => [-1, 0, 1].every((b) => [-1, 0, 1].every((a) => open.has(i(x + a, y + b)) && !path.has(i(x + a, y + b)) && !taken.has(i(x + a, y + b))))
each((x, y) => {
  const front = !open.has(i(x, y)) && inside(x, y + 1) && open.has(i(x, y + 1))
  const type = R() < 0.62 ? 'oak' : 'birch'
  if (front && x % 2 === 0 && R() < 0.62 && !taken.has(i(x, y))) plant(type, x, y) // breaks up the straight edge of the forest
  else if (lone(x, y) && R() < 0.12) { plant(R() < 0.45 ? 'bush' : type, x, y); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) taken.add(i(x + a, y + b)) }
})

const layer = () => Array(W * H).fill(-1)
const grass = layer(), dirt = layer(), woods = layer(), details = layer()
const mask = (x, y, hit) => (hit(x, y - 1) ? 1 : 0) + (hit(x, y + 1) ? 2 : 0) + (hit(x - 1, y) ? 4 : 0) + (hit(x + 1, y) ? 8 : 0)
const tree = (x, y) => inside(x, y) && !open.has(i(x, y)), lawn = (x, y) => inside(x, y) && open.has(i(x, y)) && !path.has(i(x, y))
each((x, y) => {
  const c = i(x, y)
  grass[c] = block4(T.grass, x, y)
  if (!open.has(c)) { woods[c] = inside(x, y + 1) && open.has(i(x, y + 1)) ? T.trunks + (x % 4) : block4(T.canopy, x, y); return }
  if (path.has(c)) { dirt[c] = block4(T.path, x, y); const m = mask(x, y, lawn); if (m) woods[c] = T.tufts + m }
  const m = mask(x, y, (a, b) => tree(a, b)) & ~1 // the trunks above need no fringe
  if (m) details[c] = T.leaves + m
  else if (!path.has(c)) { const r = R(); if (r < 0.2) details[c] = [T.flowersA, T.flowersB, T.fern, T.stones, T.mushrooms, T.flowersA][Math.floor(r * 30)] }
})

const tl = (name, data) => ({ id: id++, name, type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: data.map((v) => v + 1) })
const og = (name, objects) => ({ id: id++, name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects })
const layers = [tl('grass', grass), tl('path', dirt), tl('woods', woods), tl('details', details), og('entities', entities)]
const map = { type: 'map', version: '1.10', tiledversion: '1.11.2', orientation: 'orthogonal', renderorder: 'right-down', infinite: false, compressionlevel: -1,
  width: W, height: H, tilewidth: S, tileheight: S, nextlayerid: id, nextobjectid: id, layers, tilesets: [{ firstgid: 1, source: 'tiles.tsj' }] }

const tiles = [], bool = (name) => ({ name, type: 'bool', value: true }), string = (name, value) => ({ name, type: 'string', value })
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
  const at = r * 8 + c
  tiles.push({ id: T.grass + at, properties: [string('step', 'grass'), string('ground', 'grass')] })
  tiles.push({ id: T.canopy + at, properties: [bool('solid'), string('ground', 'canopy')] })
  tiles.push({ id: T.path + at, properties: [string('step', 'earth'), string('ground', 'path')] })
}
for (let c = 0; c < 4; c++) tiles.push({ id: T.trunks + c, properties: [bool('solid')] })
const tileset = { type: 'tileset', version: '1.10', tiledversion: '1.11.2', name: 'wood', image: 'tiles.png', imagewidth: 256, imageheight: 384, margin: 0, spacing: 0,
  tilewidth: S, tileheight: S, columns: 8, tilecount: 96, tiles: tiles.sort((a, b) => a.id - b.id) }
writeFileSync(`${dir}/map.tmj`, JSON.stringify(map, null, 1).replace(/\[\s+(-?[\d,\s]+?)\s+\]/g, (_, n) => `[${n.replace(/\s+/g, '')}]`))
writeFileSync(`${dir}/tiles.tsj`, JSON.stringify(tileset, null, 1))
if (process.argv.includes('--show')) for (let y = 0; y < H; y++) console.log(String(y).padStart(2), Array.from({ length: W }, (_, x) => { const e = entities.find((o) => x >= o.x / S && x < (o.x + o.width) / S && y >= o.y / S && y < (o.y + o.height) / S); return e ? e.type[0].toUpperCase() : path.has(i(x, y)) ? ':' : open.has(i(x, y)) ? '.' : '#' }).join(''))
