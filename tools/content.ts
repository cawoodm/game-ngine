// Finds, validates and compiles everything under content/. The engine only ever sees the result.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { Compiler, CompilerOptions } from 'inkjs/full'
import { EVENTS, type Content, type EntityDef, type SceneDef } from '../src/engine/content.ts'

const dirs = (p: string) => readdirSync(p).filter((n) => statSync(join(p, n)).isDirectory()).sort()
const inks = (p: string) => readdirSync(p).filter((n) => n.endsWith('.ink')).sort().map((n) => join(p, n))
const json = (p: string) => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch (e) { throw new Error(`${p}: ${(e as Error).message}`) } }

export function loadContent(root: string): Content {
  const problems: string[] = []
  const game = json(join(root, 'game.json'))
  const entities: Record<string, EntityDef> = {}
  const sounds: Record<string, string> = {}
  const listen = (dir: string, prefix: string) => {
    if (!existsSync(join(root, dir))) return
    for (const f of readdirSync(join(root, dir)).sort()) { const m = /^(.+)\.(wav|mp3|m4a|ogg)$/.exec(f); if (m) sounds[prefix + m[1]] = `${dir}/${f}` }
  }
  listen('sounds', '')
  const scripts = inks(join(root, 'story'))
  for (const id of dirs(join(root, 'entities'))) {
    const dir = join(root, 'entities', id), file = join(dir, 'entity.json')
    if (!existsSync(file)) { problems.push(`${dir}: missing entity.json`); continue }
    entities[id] = { ...json(file), id }
    const sprite = entities[id]!.sprite
    if (sprite) for (const f of ['sprite.png', 'sprite.normal.png']) if (!existsSync(join(dir, f))) problems.push(`${dir}: has a sprite but no ${f}`)
    listen(`entities/${id}`, `${id}/`)
    scripts.push(...inks(dir))
  }

  const sources = new Map(scripts.map((p) => [p, readFileSync(p, 'utf8')]))
  const errors: string[] = []
  const options = new CompilerOptions(null, [], false, (message: string) => { errors.push(message) }, {
    ResolveInkFilename: (n: string) => n,
    LoadInkFileContents: (n: string) => sources.get(n) ?? '',
  })
  let story = ''
  try { story = new Compiler(scripts.map((p) => `INCLUDE ${p}`).join('\n'), options).Compile().ToJson() as string }
  catch (e) { if (!errors.length) errors.push(String(e)) }
  problems.push(...errors)

  const scenes: Record<string, SceneDef> = {}
  const ids = new Map<string, string>() // every name on any map, for the checks below
  for (const id of dirs(join(root, 'maps'))) {
    const dir = join(root, 'maps', id)
    if (!existsSync(join(dir, 'scene.json')) || !existsSync(join(dir, 'map.tmj'))) { problems.push(`${dir}: needs both scene.json and map.tmj`); continue }
    scenes[id] = { ...json(join(dir, 'scene.json')), id }
    const map = json(join(dir, 'map.tmj')), here = new Set<string>()
    if (map.infinite) problems.push(`${id}: turn off "Infinite" in Tiled map properties`)
    if (map.tilesets.length !== 1) problems.push(`${id}: a map needs exactly one tileset`)
    for (const layer of map.layers) {
      if (layer.type === 'tilelayer' && !Array.isArray(layer.data)) problems.push(`${id} layer "${layer.name}": set the tile layer format to CSV in Tiled`)
      if (layer.type !== 'objectgroup') continue
      for (const o of layer.objects) {
        const type = o.type || o.class
        if (type === 'marker') continue
        if (!entities[type]) { problems.push(`${id} object ${o.id}: no entity folder called "${type}"`); continue }
        const name = o.name || type
        if (here.has(name)) problems.push(`${id}: two objects are called "${name}"; give each a unique name`)
        here.add(name); ids.set(name, type)
      }
    }
    const grounds = new Set<string>()
    for (const { source } of map.tilesets) for (const t of json(join(dir, source)).tiles ?? []) for (const p of t.properties ?? []) {
      if (p.name === 'ground') grounds.add(p.value)
      if (p.name === 'entity' && !entities[p.value]) problems.push(`${id}/${source} tile ${t.id}: no entity folder called "${p.value}"`)
    }
    for (const name of Object.entries(scenes[id]!.ground ?? {}).flatMap(([n, g]) => (g.overgrown ? [n, g.overgrown] : [n]))) if (!grounds.has(name)) problems.push(`${id}/scene.json: no tile has the ground "${name}"`)
    if (!here.has(game.player)) problems.push(`${id}: the player entity "${game.player}" is not placed`)
  }
  if (!scenes[game.map]) problems.push(`game.json: no map folder called "${game.map}"`)

  // Typos that Ink itself cannot see: unknown events, entity ids and item names.
  const text = [...sources].map(([file, src]) => [file, src.replace(/\/\/.*$/gm, '')] as const)
  const all = text.map(([, s]) => s).join('\n')
  const items = new Set([...all.matchAll(/^\s*LIST\s+\w+\s*=\s*(.+)$/gm)].flatMap((m) => m[1]!.split(',').map((v) => v.replace(/[()\s]/g, ''))))
  for (const [file, src] of text) {
    for (const m of src.matchAll(/^\s*=\s*(on_\w+)/gm)) if (!(EVENTS as readonly string[]).includes(m[1]!)) problems.push(`${file}: unknown event "${m[1]}" (known: ${EVENTS.join(', ')})`)
    for (const m of src.matchAll(/\b(set_state|state|show|hide|face|walk_to|bark|play)\(\s*"(\w+)"/g)) if (!ids.has(m[2]!)) problems.push(`${file}: ${m[1]}() names "${m[2]}", which is not on any map`)
  }
  for (const [file, src] of text) for (const m of src.matchAll(/\btravel\(\s*"([^"]+)"/g)) if (!scenes[m[1]!]) problems.push(`${file}: travel() names "${m[1]}", but there is no such map folder`)
  for (const [file, src] of text) for (const m of src.matchAll(/\bplay\(\s*(?:"(\w+)"|self)\s*,\s*"([^"{]+)"/g)) {
    const type = m[1] ? ids.get(m[1]) : Object.keys(entities).find((id) => file.startsWith(join(root, 'entities', id) + sep))
    if (type && !sounds[`${type}/${m[2]}`] && !sounds[m[2]!]) problems.push(`${file}: play() names "${m[2]}", but there is no such sound in entities/${type} or sounds`)
  }
  const heard = (where: string, key?: string) => { if (key && !sounds[key]) problems.push(`${where}: no sound called "${key}"`) }
  for (const e of Object.values(entities)) for (const key of [e.steps, ...[e, ...Object.values(e.states ?? {})].map((s) => s.sound?.file)]) heard(`${e.id}/entity.json`, key)
  for (const key of [game.sounds?.taken, game.sounds?.dropped]) heard('game.json', key)
  for (const s of Object.values(scenes)) for (const key of [s.sounds?.music?.file, s.sounds?.ambient?.file]) heard(`${s.id}/scene.json`, key)
  for (const e of Object.values(entities)) if (e.item && !items.has(e.item)) problems.push(`${e.id}: item "${e.item}" is not declared in any LIST`)

  if (problems.length) throw new Error(`Content problems:\n  - ${problems.join('\n  - ')}`)
  return { game, scenes, entities, story, sounds }
}
