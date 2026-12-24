import '@fontsource/im-fell-english/latin-400.css'
import './style.css'
import content from 'virtual:content'
import { Audio } from './engine/audio'
import { CHANNELS, DEFAULT_VOLUME, type Volumes } from './engine/content'
import { bindInput } from './engine/input'
import { Rain } from './engine/rain'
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

const VOLUME = 'volume'
const volume = { // kept apart from the save, so that starting again keeps it
  read(): Volumes {
    const v = Object.fromEntries(CHANNELS.map((c) => [c, DEFAULT_VOLUME])) as Volumes
    try {
      const kept = JSON.parse(localStorage.getItem(VOLUME) ?? 'null') as Partial<Volumes> | null
      for (const c of CHANNELS) if (typeof kept?.[c] === 'number') v[c] = Math.min(100, Math.max(0, kept[c]))
    } catch { /* unreadable: use the defaults */ }
    return v
  },
  write: (v: Volumes) => { try { localStorage.setItem(VOLUME, JSON.stringify(v)) } catch { /* private mode */ } },
}

async function main(): Promise<void> {
  document.title = content.game.title
  const volumes = volume.read()
  const audio = new Audio(content, base, volumes)
  const ui = new Ui($('ui'), content, volumes)
  addEventListener('unhandledrejection', (e) => { console.error(e.reason) })
  const file = async <T,>(name: string): Promise<T> => {
    const r = await fetch(`${base}content/maps/${content.game.map}/${name}`)
    if (!r.ok) throw new Error(`Could not load ${name}`)
    return r.json() as Promise<T>
  }
  const renderer = new Renderer(canvas, content, base, MAP)
  const [map] = await Promise.all([file<TiledMap & { tilesets: { source: string }[] }>(MAP), renderer.load()])
  const tileset = await file<TiledTileset>(map.tilesets[0]!.source)
  const rain = new Rain($<HTMLCanvasElement>('rain'))

  let session: Session
  const begin = () => { session = new Session(content, map, tileset, ui, (s) => store.write(s)); renderer.show(session.world) }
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
    volume: (channel, v) => { audio.setVolume(channel, v); volume.write(volumes) },
    restart: () => { store.clear(); location.reload() },
  }

  begin()
  const resize = () => { renderer.resize(); rain.resize() }
  resize()
  addEventListener('resize', resize)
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
    rain.draw(dt, renderer.above(session!.player.self))
    ui.follow()
    audio.update(session!.world, session!.player.self)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  $('loading').remove()

  if (import.meta.env.DEV) Object.assign(window, { session: () => session, renderer, audio })

  const save = store.read()
  const how = await ui.title(!!save)
  if (how === 'resume' && save) {
    try { session!.restore(save) } catch (e) { console.warn('Save does not fit this version; starting over', e); begin(); void session!.start() }
  } else { store.clear(); void session!.start() }

  // Walking alone does not trigger a save, so keep the position when the page is put away.
  addEventListener('pagehide', () => session.checkpoint())
  document.addEventListener('visibilitychange', () => { if (document.hidden) session.checkpoint() })

  bindInput(canvas, {
    go: (d) => { if (!session.script.busy) session.player.go(d) },
    halt: () => session.player.halt(),
    use: () => { if (free() && session.player.idle) session.player.interactAhead() },
    tap: (x, y) => {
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
