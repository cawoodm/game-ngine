// Writes the first draft of the ward as Tiled JSON. After that the map belongs to Tiled:
// this refuses to overwrite an existing map unless --force is given.
import { existsSync, writeFileSync } from 'node:fs'
import { TILE as T } from './tiles.mjs'

const dir = 'content/maps/gallow-ward', W = 40, H = 34, S = 32
if (existsSync(`${dir}/map.tmj`) && !process.argv.includes('--force')) {
  console.error('map.tmj already exists; edit it in Tiled, or pass --force to start over.')
  process.exit(1)
}
const layer = () => Array(W * H).fill(-1)
const ground = layer(), walls = layer(), trim = layer(), details = layer()
const i = (x, y) => y * W + x
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H
const set = (l, x, y, id) => { if (inside(x, y)) l[i(x, y)] = id }
const rect = (x, y, w, h, f) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (inside(a, b)) f(a, b) }
const block4 = (base) => (x, y) => base + (y % 4) * 8 + (x % 4)
const cobble = block4(T.cobble), earth = block4(T.earth), roof = block4(T.roof)

rect(0, 0, W, H, (x, y) => set(ground, x, y, cobble(x, y)))
rect(14, 3, 23, 7, (x, y) => set(ground, x, y, earth(x, y)))
rect(20, 6, 2, 4, (x, y) => set(ground, x, y, cobble(x, y)))
rect(22, 6, 8, 1, (x, y) => set(ground, x, y, cobble(x, y)))
rect(0, 23, W, 3, (x, y) => set(ground, x, y, T.water))
rect(18, 23, 4, 3, (x, y) => set(ground, x, y, T.plank))
rect(0, 23, W, 1, (x, y) => ground[i(x, y)] === T.water && set(details, x, y, T.quayN))
rect(0, 25, W, 1, (x, y) => ground[i(x, y)] === T.water && set(details, x, y, T.quayS))

const roofs = new Set()
function building(x, y, w, h, kind, doors = [], lit = []) {
  rect(x, y, w, h, (a, b) => {
    const fromBottom = y + h - 1 - b
    if (fromBottom > 1) { set(walls, a, b, roof(a, b)); roofs.add(i(a, b)) }
    else set(walls, a, b, (fromBottom ? (kind === 'stone' ? T.stoneTop : T.timberTop) : (kind === 'stone' ? T.stoneBase : T.timberBase)) + (a % 4))
  })
  const top = y + h - 2, base = y + h - 1
  for (let a = x + 1; a < x + w - 1; a += 2) set(details, a, top, lit.includes(a) ? T.windowLit : T.windowDark)
  for (const d of doors) { set(details, d, base, T.door); set(details, d, top, -1) }
}
building(-1, -1, 4, 25, 'stone'); building(37, -1, 4, 25, 'stone')          // side streets
rect(0, 21, 3, 2, (x, y) => { set(walls, x, y, (y === 21 ? T.stoneTop : T.stoneBase) + (x % 4)) })
rect(37, 21, 3, 2, (x, y) => { set(walls, x, y, (y === 21 ? T.stoneTop : T.stoneBase) + (x % 4)) })
rect(0, 21, 3, 2, (x, y) => roofs.delete(i(x, y))); rect(37, 21, 3, 2, (x, y) => roofs.delete(i(x, y)))
building(3, -1, 11, 9, 'stone', [8], [5])
building(14, -1, 10, 4, 'stone')
building(24, -1, 10, 7, 'stone', [28], [25, 31])                             // chapel
building(34, -1, 3, 5, 'stone')
building(3, 12, 9, 7, 'timber', [8], [4, 6, 10])                             // inn
building(23, 12, 4, 5, 'timber', [25])
building(28, 14, 9, 6, 'timber', [32], [35])                                 // apothecary
rect(0, 26, 3, 5, (x, y) => { set(walls, x, y, roof(x, y)); roofs.add(i(x, y)) })
rect(37, 26, 3, 5, (x, y) => { set(walls, x, y, roof(x, y)); roofs.add(i(x, y)) })
rect(0, 31, W, 3, (x, y) => { set(walls, x, y, roof(x, y)); roofs.add(i(x, y)) })
building(25, 26, 8, 4, 'timber', [28])

for (const c of roofs) {
  const x = c % W, y = (c / W) | 0
  const gap = (a, b) => inside(a, b) && !roofs.has(i(a, b))
  const n = gap(x, y - 1), s = gap(x, y + 1), w = gap(x - 1, y), e = gap(x + 1, y)
  const id = n && w ? T.edgeNW : n && e ? T.edgeNE : s && w ? T.edgeSW : s && e ? T.edgeSE : n ? T.edgeN : s ? T.edgeS : w ? T.edgeW : e ? T.edgeE : -1
  if (id >= 0) set(trim, x, y, id)
}
for (let x = 14; x < 37; x++) if (x !== 20 && x !== 21) set(walls, x, 10, T.fence)
for (let y = 8; y < 10; y++) set(walls, 14, y, T.fenceV)
for (const [x, y] of [[7, 14], [30, 15], [10, 2], [28, 1], [24, 13], [19, 32], [6, 32]]) set(details, x, y, T.chimney)
for (const [x, y] of [[15, 20], [10, 9], [23, 21], [9, 29]]) set(details, x, y, T.drain)
for (const [x, y] of [[7, 27], [16, 18], [27, 20], [20, 12], [6, 10], [34, 28], [13, 15], [21, 28], [30, 21]]) set(details, x, y, T.puddle)
for (const [x, y] of [[3, 20], [22, 13], [36, 21], [28, 13], [35, 13], [4, 30], [13, 12], [36, 30]]) set(details, x, y, T.moss)

let id = 1
const obj = (type, x, y, o = {}) => {
  const { name = '', w = 1, h = 1, props = {} } = o
  return { id: id++, name, type, x: x * S, y: y * S, width: w * S, height: h * S, rotation: 0, visible: true,
    ...(Object.keys(props).length && { properties: Object.entries(props).map(([k, value]) => ({ name: k, type: 'string', value })) }) }
}
const entities = [
  obj('player', 7, 28), obj('pip', 23, 27, { props: { facing: 'left' } }), obj('tobias', 9, 19), obj('brandt', 20, 11), obj('agnes', 28, 6),
  obj('vey', 32, 20), obj('osric', 33, 12), obj('iron_gate', 20, 10, { w: 2 }), obj('cellar_door', 34, 12), obj('well', 16, 15, { w: 2 }),
  obj('statue', 18, 13), obj('cart', 14, 21, { w: 2 }), obj('notice_board', 12, 26),
  obj('barrels', 12, 18), obj('barrels', 34, 27, { name: 'barrels_quay' }), obj('barrels', 36, 20, { name: 'barrels_vey' }),
  obj('crates', 29, 13, { name: 'crates_yard' }), obj('crates', 4, 27), obj('crates', 22, 18, { name: 'crates_square' }),
  obj('street_lamp', 10, 26, { name: 'lamp_quay' }), obj('street_lamp', 22, 22, { name: 'lamp_bridge' }),
  obj('street_lamp', 11, 20, { name: 'lamp_inn' }), obj('street_lamp', 19, 17, { name: 'lamp_square' }), obj('street_lamp', 13, 11, { name: 'lamp_wall' }),
  obj('ledger_page', 17, 6), obj('grave', 16, 6, { name: 'fresh_grave', props: { state: 'fresh' } }),
  ...[[16, 8], [18, 8], [18, 4], [16, 4], [20, 4], [32, 8], [34, 8], [36, 7], [30, 8], [35, 5]].map(([x, y], n) => obj('grave', x, y, { name: `grave_${n + 1}` })),
  obj('chapel_yard', 20, 9, { w: 2 }), obj('canal', 0, 23, { w: W, h: 3 }),
]
const markers = [obj('marker', 19, 12, { name: 'brandt_aside' }), obj('marker', 33, 13, { name: 'cellar_mouth' })]

const tl = (name, data) => ({ id: id++, name, type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data: data.map((v) => v + 1) })
const og = (name, objects) => ({ id: id++, name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects })
const layers = [tl('ground', ground), tl('walls', walls), tl('trim', trim), tl('details', details), og('entities', entities), og('markers', markers)]
const map = { type: 'map', version: '1.10', tiledversion: '1.11.2', orientation: 'orthogonal', renderorder: 'right-down', infinite: false, compressionlevel: -1,
  width: W, height: H, tilewidth: S, tileheight: S, nextlayerid: 9, nextobjectid: id, layers, tilesets: [{ firstgid: 1, source: 'tiles.tsj' }] }

const prop = (o) => Object.entries(o).map(([name, value]) => ({ name, type: typeof value === 'string' ? 'string' : 'bool', value }))
const tiles = []
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) tiles.push({ id: T.roof + r * 8 + c, properties: prop({ castsShadow: true, solid: true }) })
for (const b of [T.stoneTop, T.stoneBase, T.timberTop, T.timberBase]) for (let c = 0; c < 4; c++) tiles.push({ id: b + c, properties: prop({ solid: true }) })
for (const f of [T.fence, T.fenceV]) tiles.push({ id: f, properties: prop({ castsShadow: true, solid: true }) })
for (let f = 0; f < 4; f++) tiles.push({ id: T.water + f, properties: prop({ solid: true }), ...(f === 0 && { animation: [0, 1, 2, 3].map((k) => ({ duration: 260, tileid: T.water + k })) }) })
const step = (value) => [{ name: 'step', type: 'string', value }]
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) tiles.push({ id: T.earth + r * 8 + c, properties: [...step('grass'), ...prop({ ground: 'grass' })] })
tiles.push({ id: T.plank, properties: step('wood') })
tiles.push({ id: T.windowLit, properties: [{ name: 'entity', type: 'string', value: 'window_glow' }] })
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) tiles.push({ id: T.cobble + r * 8 + c, properties: prop({ ground: 'cobble' }) })
const tileset = { type: 'tileset', version: '1.10', tiledversion: '1.11.2', name: 'ward', image: 'tiles.png', imagewidth: 256, imageheight: 352, margin: 0, spacing: 0,
  tilewidth: S, tileheight: S, columns: 8, tilecount: 88, tiles: tiles.sort((a, b) => a.id - b.id) }
writeFileSync(`${dir}/map.tmj`, JSON.stringify(map, null, 1).replace(/\[\s+([\d,\s]+?)\s+\]/g, (_, n) => `[${n.replace(/\s+/g, '')}]`))
writeFileSync(`${dir}/tiles.tsj`, JSON.stringify(tileset, null, 1))
