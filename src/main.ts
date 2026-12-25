import '@fontsource/im-fell-english/latin-400.css'
import './style.css'
import content from 'virtual:content'
import { Audio } from './engine/audio'
import { CHANNELS, DEFAULT_VOLUME, LOOKS, PACE, type Settings, type Volumes } from './engine/content'
import { bindInput } from './engine/input'
import { Renderer } from './engine/render'
import { Session, type Save } from './engine/session'
import { Ui } from './engine/ui'
import type { TiledMap, TiledTileset } from './engine/world'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('world')
const base = import.meta.env.BASE_URL
const MAP = import.meta.env.DEV ? 'map.tmj' : 'map.json' // see closeBundle in vite.config.ts
const KEY = `save:${content.game.map}`
const store = {
  read(): Save | null { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null; return s?.version === 1 ? s : null } catch { return null } },
  write(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode: play on without saving */ } },
  clear() { try { localStorage.removeItem(KEY) } catch { /* nothing to clear */ } },
}

const SETTINGS = 'settings'
const settings = { // kept apart from the save, so that starting again keeps them
  read(): Settings {
    const s: Settings = { volumes: Object.fromEntries(CHANNELS.map((c) => [c, DEFAULT_VOLUME])) as Volumes, pace: PACE.normal, look: 'none' }
    const within = (v: unknown, min: number, max: number, or: number) => (typeof v === 'number' ? Math.min(max, Math.max(min, v)) : or)
    try {
      const kept = JSON.parse(localStorage.getItem(SETTINGS) ?? 'null') as Partial<Settings> | null
      // Volumes once had a place of their own.
      const volumes = kept?.volumes ?? (JSON.parse(localStorage.getItem('volume') ?? 'null') as Partial<Volumes> | null)
      for (const c of CHANNELS) s.volumes[c] = within(volumes?.[c], 0, 100, DEFAULT_VOLUME)
      s.look = LOOKS.find((l) => l === kept?.look) ?? 'none'
      s.pace = within(kept?.pace, PACE.min, PACE.max, PACE.normal)
    } catch { /* unreadable: use the defaults */ }
    return s
  },
  write: (s: Settings) => { try { localStorage.setItem(SETTINGS, JSON.stringify(s)) } catch { /* private mode */ } },
}

/** ?debug lists what goes wrong on screen, for devices without a console. ?webgpu tries WebGPU. */
const report = new URLSearchParams(location.search).has('debug') ? document.createElement('pre') : null
if (report) {
  report.id = 'report'
  document.body.append(report)
  const add = (...a: unknown[]) => { if (report.childElementCount < 12) { const p = document.createElement('div'); p.textContent = a.map((v) => (v instanceof Error ? v.message : String(v))).join(' ').slice(0, 600); report.append(p) } }
  for (const kind of ['error', 'warn'] as const) { const plain = console[kind]; console[kind] = (...a: unknown[]) => { plain(...a); add(...a) } }
  addEventListener('error', (e) => add(e.message))
}

async function main(): Promise<void> {
  document.title = content.game.title
  const chosen = settings.read()
  const audio = new Audio(content, base, chosen.volumes)
  const ui = new Ui($('ui'), content, chosen)
  addEventListener('unhandledrejection', (e) => { console.error(e.reason) })
  const file = async <T,>(scene: string, name: string): Promise<T> => {
    const r = await fetch(`${base}content/maps/${scene}/${name}`)
    if (!r.ok) throw new Error(`Could not load ${name}`)
    return r.json() as Promise<T>
  }
  const renderer = new Renderer(canvas, content, base, MAP)
  const load = async (id: string) => {
    const def = content.scenes[id]
    if (!def) throw new Error(`No scene called "${id}"`)
    const [map, stage] = await Promise.all([file<TiledMap & { tilesets: { source: string }[] }>(id, MAP), renderer.prepare(def)])
    return { def, map, stage, tileset: await file<TiledTileset>(id, map.tilesets[0]!.source) }
  }
  type Scene = Awaited<ReturnType<typeof load>>

  let session: Session, scene: Scene
  const begin = (s: Scene) => { scene = s; session = new Session(content, s.def.id, s.map, s.tileset, ui, keep); renderer.show(session.world, s.stage); walkAtPace() }
  const walkAtPace = () => { session.player.self.speed = (content.game.walkSpeed * chosen.pace) / 100 }
  const crop = (id: string, sx: number, sy: number, w: number, h: number) => {
    const sheet = renderer.sheets.get(id)
    if (!sheet) return null
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    c.getContext('2d')!.drawImage(sheet.image, sx, sy, w, h, 0, 0, w, h)
    return c
  }
  ui.hooks = {
    portrait: (name) => { const d = Object.values(content.entities).find((e) => e.name === name && e.sprite?.walks); return d ? crop(d.id, 4, 3, 24, 26) : null },
    icon: (id) => { const f = content.entities[id]?.sprite?.frame; return f ? crop(id, 0, 0, f[0], f[1]) : null },
    above: (e) => renderer.above(e),
    useItem: (item) => session.useItem(item),
    sound: (key, at) => audio.play(key, at, session.player.self),
    volume: (channel, v) => { audio.setVolume(channel, v); settings.write(chosen) },
    pace: () => { walkAtPace(); settings.write(chosen) },
    look: (l) => { renderer.wear(l); settings.write(chosen) },
    restart: () => { if (!trial) store.clear(); location.reload() },
    travel: async () => {
      const { onward } = session
      if (!onward) throw new Error('The story has not said where to go')
      begin(await load(onward.scene!))
      session.restore(onward)
    },
  }

  // For writers: ?scene=<folder> begins there, with nothing carried over, and leaves the saved game alone.
  const asked = new URLSearchParams(location.search).get('scene'), trial = asked && content.scenes[asked] ? asked : null
  const keep = (s: Save) => { if (!trial) store.write(s) }
  const save = trial ? null : store.read(), here = save?.scene ?? content.game.map
  renderer.wear(chosen.look)
  await renderer.load()
  begin(await load(trial ?? (content.scenes[here] ? here : content.game.map)))
  renderer.resize()
  addEventListener('resize', () => renderer.resize())
  let last = performance.now()
  // The press that ends a conversation must not start it again.
  let talkedAt = -1e9
  const free = () => !session.script.busy && performance.now() - talkedAt > 350
  const frame = (now: number) => {
    const real = (now - last) / 1000
    last = now
    const dt = Math.min(0.05, real)
    session!.update(dt)
    if (session!.script.busy) talkedAt = now
    renderer.draw(Math.min(real, 0.2), session!.player.self)
    ui.follow()
    audio.update(session!.world, session!.player.self, scene.def)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  $('loading').remove()
  if (report) setInterval(() => { report.dataset.device = renderer.describe() }, 1000)

  if (import.meta.env.DEV) Object.assign(window, { session: () => session, renderer, audio })

  const afresh = async () => {
    if (!trial) store.clear()
    const first = trial ?? content.game.map
    begin(scene.def.id === first ? scene : await load(first))
    void session!.start()
  }
  const how = await ui.title(!!save)
  if (how === 'resume' && save) {
    try { session!.restore(save) } catch (e) { console.warn('Save does not fit this version; starting over', e); await afresh() }
  } else await afresh()

  // Walking alone does not trigger a save, so keep the position when the page is put away.
  addEventListener('pagehide', () => session.checkpoint())
  document.addEventListener('visibilitychange', () => { if (document.hidden) session.checkpoint() })

  bindInput(canvas, {
    go: (d) => { if (!session.script.busy) session.player.go(d) },
    halt: () => session.player.halt(),
    use: () => { if (free() && session.player.idle) session.player.interactAhead() },
    tap: (x, y) => {
      if (session.script.busy) { ui.pressOutside(); return }
      if (!free()) return
      const e = renderer.pick(x, y), t = e && e !== session.player.self && session.script.handles(e.def.id, 'on_interact') ? e : renderer.toTile(x, y)
      session.player.goTo(t.x, t.y)
    },
  })
}

main().catch((e) => {
  console.error(e)
  $('loading').textContent = `The lantern would not light. ${(e as Error).message}`
})
