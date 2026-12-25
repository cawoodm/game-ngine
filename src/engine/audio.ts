// Plays sounds from where they happen. The game is complete without it: every failure here is silence.
import { CHANNELS, DEFAULT_VOLUME, type Channel, type Content, type SceneDef, type SoundDef, type Volumes } from './content'
import type { Entity, World } from './world'

interface Loop { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode }

export class Audio {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private readonly channels = {} as Record<Channel, GainNode>
  private readonly files = new Map<string, Promise<ArrayBuffer | null>>()
  private readonly buffers = new Map<string, AudioBuffer>()
  private readonly loops = new Map<string, Loop>()
  private touched = false

  constructor(content: Content, base: string, private readonly volumes: Volumes) {
    for (const [key, path] of Object.entries(content.sounds)) this.files.set(key, download(`${base}content/${path}`))
    // Browsers block sound until the first touch, click or key, and phones take it away again after a call or a
    // switch of app. So nothing is opened before then, and every later press checks. Safari counts touchend and
    // click as a press but not pointerup; Chrome counts them all.
    for (const type of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(type, () => { this.touched = true; this.wake() }, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend(); else this.wake() })
  }

  /** With everything at zero, let go of the speaker, so that a phone can go on playing its own music. */
  private get silent(): boolean { return CHANNELS.every((c) => !this.volumes[c]) }

  setVolume(channel: Channel, volume: number): void {
    this.volumes[channel] = volume
    if (this.silent) { void this.ctx?.suspend(); return }
    this.wake()
    if (this.ctx) this.channels[channel].gain.setTargetAtTime(level(volume), this.ctx.currentTime, 0.03)
  }

  private wake(): void {
    if (!this.touched || this.silent || document.hidden) return
    try {
      if (!this.ctx) this.open()
      if (this.ctx!.state !== 'running') void this.ctx!.resume().catch(() => {})
    } catch (e) { console.warn('No sound', e) }
  }

  private open(): void {
    // Without this an iPhone's silent switch mutes the game. The game has its own sound button.
    const session = (navigator as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    this.master.gain.setValueAtTime(0, ctx.currentTime)
    this.master.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5)
    const limiter = ctx.createDynamicsCompressor() // lets the mix be loud without clipping when sounds pile up
    limiter.threshold.value = -8; limiter.ratio.value = 12; limiter.attack.value = 0.002; limiter.release.value = 0.15
    this.master.connect(limiter).connect(ctx.destination)
    for (const c of CHANNELS) {
      this.channels[c] = ctx.createGain()
      this.channels[c].gain.value = level(this.volumes[c])
      this.channels[c].connect(this.master)
    }
    // Older iPhones only unlock once something is played during the press itself.
    const silence = ctx.createBufferSource()
    silence.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    silence.connect(ctx.destination); silence.start()
    for (const [key, file] of this.files) void file
      .then((data) => (data ? ctx.decodeAudioData(data) : Promise.reject(new Error('could not be loaded'))))
      .then((b) => { this.buffers.set(key, b) })
      .catch((e) => { console.warn(`Sound "${key}"`, e) })
  }

  /** One sound, once; quieter and to one side if it happens away from the listener. */
  play(key: string, at?: Entity, listener?: Entity): void {
    const ctx = this.ctx, buffer = this.buffers.get(key)
    if (!ctx || ctx.state !== 'running' || !buffer) return
    const { distance, side } = at && listener ? bearing(at, listener) : { distance: 0, side: 0 }
    const { source, gain, pan } = this.voice(ctx, buffer, 'effects')
    source.playbackRate.value = 0.92 + Math.random() * 0.16 // no two footsteps alike
    gain.gain.value = 1 / (1 + distance / 7)
    pan.pan.value = side
    source.start()
  }

  /** Called every frame: keeps the loops matched to what can be heard. */
  update(world: World, listener: Entity, scene: SceneDef): void {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const { music, ambient } = scene.sounds ?? {}
    // Named by file, so that a change of scene fades one out as the other comes in.
    const wanted = new Set<string>(world.entities.keys())
    if (music) { wanted.add(`:${music.file}`); this.loop(`:${music.file}`, music, music.volume ?? 1, 0, 'music') }
    if (ambient) { wanted.add(`:${ambient.file}`); this.loop(`:${ambient.file}`, ambient, ambient.volume ?? 1, 0) }
    for (const id of [...this.loops.keys()]) if (!wanted.has(id)) this.loop(id, null, 0, 0)
    for (const e of world.entities.values()) {
      const def = e.visible ? world.look(e).sound : null
      const { distance, side } = def ? bearing(e, listener) : { distance: 0, side: 0 }
      const near = def ? Math.max(0, 1 - distance / (def.radius ?? 6)) : 0
      this.loop(e.id, def ?? null, (def?.volume ?? 1) * near * near, side)
    }
  }

  private loop(id: string, def: SoundDef | null, volume: number, side: number, channel: Channel = 'ambient'): void {
    const ctx = this.ctx!
    let l = this.loops.get(id)
    if (!volume || !def) { // out of earshot
      if (l) { this.loops.delete(id); l.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); l.source.stop(ctx.currentTime + 0.6) }
      return
    }
    if (!l) {
      const buffer = this.buffers.get(def.file)
      if (!buffer) return
      l = this.voice(ctx, buffer, channel)
      l.source.loop = true
      l.gain.gain.value = 0
      l.source.start(0, channel === 'music' ? 0 : Math.random() * buffer.duration) // so that neighbours do not crackle in step
      this.loops.set(id, l)
    }
    l.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.12)
    l.pan.pan.setTargetAtTime(side, ctx.currentTime, 0.12)
  }

  private voice(ctx: AudioContext, buffer: AudioBuffer, channel: Channel): Loop {
    const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner()
    source.buffer = buffer
    source.connect(gain).connect(pan).connect(this.channels[channel])
    source.onended = () => { pan.disconnect() }
    return { source, gain, pan }
  }
}

/** A phone on the move drops the odd file, and one that never came would be silent for good, so ask again a few times. */
async function download(url: string): Promise<ArrayBuffer | null> {
  for (const wait of [0, 1, 4, 15]) {
    await new Promise((r) => setTimeout(r, wait * 1000))
    try { const r = await fetch(url); if (r.ok) return await r.arrayBuffer(); if (r.status === 404) return null } catch { /* offline: try again */ }
  }
  return null
}

/** Slider position to loudness: the default leaves the mix as made, with room above it. */
export const level = (volume: number): number => (volume / DEFAULT_VOLUME) ** 1.6

/** Distance in tiles to the nearest part of a thing, and how far to the left (-) or right (+) that is. */
export function bearing(at: Entity, listener: Entity): { distance: number; side: number } {
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  const dx = clamp(listener.px, at.px, at.px + at.w - 1) - listener.px, dy = clamp(listener.py, at.py, at.py + at.h - 1) - listener.py
  return { distance: Math.hypot(dx, dy), side: clamp(dx / 9, -0.8, 0.8) }
}
