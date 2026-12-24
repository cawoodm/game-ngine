// Swipes, taps and keys. Gesture is plain logic so it can be tested without a browser.
import type { Facing } from './content'

export interface GestureHandlers {
  /** The finger is pulling this way, or has just been flicked this way. */
  go(dir: Facing): void
  /** A held steer was released. */
  halt(): void
  tap(x: number, y: number): void
}
const PULL = 18, LEASH = 44, FLICK_MS = 320

export class Gesture {
  private id: number | null = null
  private ax = 0
  private ay = 0
  private t0 = 0
  private dir: Facing | null = null

  constructor(private readonly on: GestureHandlers) {}

  down(id: number, x: number, y: number, t: number): void {
    if (this.id !== null) return
    this.id = id; this.ax = x; this.ay = y; this.t0 = t; this.dir = null
  }
  move(id: number, x: number, y: number): void {
    if (id !== this.id) return
    const dx = x - this.ax, dy = y - this.ay, d = Math.hypot(dx, dy)
    if (d < PULL) return
    const dir: Facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    if (dir !== this.dir) { this.dir = dir; this.on.go(dir) }
    // The origin trails the finger, so changing direction never needs a long drag back.
    if (d > LEASH) { this.ax = x - (dx / d) * LEASH; this.ay = y - (dy / d) * LEASH }
  }
  up(id: number, x: number, y: number, t: number): void {
    if (id !== this.id) return
    this.move(id, x, y)
    this.id = null
    if (!this.dir) this.on.tap(x, y)
    else if (t - this.t0 > FLICK_MS) this.on.halt()
  }
  cancel(id: number): void {
    if (id !== this.id) return
    this.id = null
    if (this.dir) this.on.halt()
  }
}

const KEYS: Record<string, Facing> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }

export function bindInput(el: HTMLElement, on: GestureHandlers & { use(): void }): void {
  const g = new Gesture(on)
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); g.down(e.pointerId, e.clientX, e.clientY, e.timeStamp) })
  el.addEventListener('pointermove', (e) => g.move(e.pointerId, e.clientX, e.clientY))
  el.addEventListener('pointerup', (e) => g.up(e.pointerId, e.clientX, e.clientY, e.timeStamp))
  el.addEventListener('pointercancel', (e) => g.cancel(e.pointerId))
  const held: Facing[] = []
  addEventListener('keydown', (e) => {
    const focus = e.target as HTMLElement
    if (focus.closest?.('.modal')) return
    const dir = KEYS[e.code]
    if (dir) { e.preventDefault(); if (!e.repeat) { held.push(dir); on.go(dir) } }
    else if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') && !e.repeat && !focus.closest?.('button')) { e.preventDefault(); on.use() }
  })
  addEventListener('keyup', (e) => {
    const dir = KEYS[e.code], i = dir ? held.indexOf(dir) : -1
    if (i < 0) return
    held.splice(i, 1)
    const last = held.at(-1)
    if (last) on.go(last); else on.halt()
  })
  addEventListener('blur', () => { if (held.length) { held.length = 0; on.halt() } })
}
