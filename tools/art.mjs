// npm run art — redraws every generated sheet and its matching normal map into content/.
import { Surface } from './paint.mjs'
import { tileset } from './tiles.mjs'
import { CAST, PROPS, character } from './sprites.mjs'

const write = (dir, name, color, normal) => { color.save(`${dir}/${name}.png`); normal.save(`${dir}/${name}.normal.png`) }
const t = tileset()
write('content/maps/gallow-ward', 'tiles', t.color, t.normal)
const sheets = { ...Object.fromEntries(Object.entries(CAST).map(([k, v]) => [k, character(v)])), ...Object.fromEntries(Object.entries(PROPS).map(([k, f]) => [k, f()])) }
for (const [id, s] of Object.entries(sheets)) write(`content/entities/${id}`, 'sprite', s, s.normals(0.55))

if (process.argv[2]) { // optional contact sheet for reviewing the art
  const all = Object.values(sheets), c = new Surface(620, 700); let x = 4, y = 4, row = 0
  c.fill(0, 0, 620, 700, () => ({ c: [52, 56, 66] }))
  for (const s of all) { if (x + s.w > 612) { x = 4; y += row + 4; row = 0 } c.blit(s, x, y); x += s.w + 4; row = Math.max(row, s.h) }
  c.save(process.argv[2])
}
