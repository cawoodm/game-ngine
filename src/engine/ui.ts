// Everything drawn with HTML on top of the world.
import type { Content } from './content'
import type { Line } from './script'
import type { Interface } from './session'
import type { Entity } from './world'

export interface UiHooks {
  portrait(name: string): HTMLCanvasElement | null
  icon(entityId: string): HTMLCanvasElement | null
  above(e: Entity): { x: number; y: number }
  useItem(item: string): void
  restart(): void
  sound(key: string, at?: Entity): void
  mute(muted: boolean): void
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text) n.textContent = text
  return n
}

export class Ui implements Interface {
  hooks!: UiHooks
  private readonly goal = el('p', 'goal')
  private readonly satchel = el('button', 'satchel')
  private readonly soundButton = el('button', 'sound')
  private readonly toasts = el('div', 'toasts')
  private readonly barks = new Map<HTMLElement, Entity>()
  private readonly box = el('section', 'box modal')
  private items: string[] = []
  private closeTimer = 0

  constructor(private readonly root: HTMLElement, private readonly content: Content, private muted: boolean) {
    this.toasts.setAttribute('role', 'status')
    this.box.hidden = true
    this.goal.hidden = true
    this.satchel.type = 'button'
    this.satchel.onclick = () => this.openSatchel()
    this.soundButton.type = 'button'
    // Let go of the focus after a tap, so that Space goes back to using things.
    this.soundButton.onclick = (e) => { this.toggleSound(); if (e.detail) this.soundButton.blur() }
    this.labelSound()
    root.append(this.goal, this.satchel, this.soundButton, this.toasts, this.box)
    this.inventory([])
  }

  title(canResume: boolean): Promise<'new' | 'resume'> {
    const g = this.content.game, page = el('section', 'title modal')
    page.append(el('h1', '', g.title), el('p', '', g.tagline))
    return new Promise((resolve) => {
      const go = (how: 'new' | 'resume') => { page.classList.add('gone'); setTimeout(() => page.remove(), 700); resolve(how) }
      const button = (label: string, how: 'new' | 'resume', cls = '') => { const b = el('button', cls, label); b.type = 'button'; b.onclick = () => go(how); page.append(b); return b }
      const first = canResume ? button(g.resume, 'resume') : button(g.begin, 'new')
      if (canResume) button(g.restart, 'new', 'quiet')
      page.append(el('small', '', g.help))
      this.root.append(page)
      first.focus({ preventScroll: true })
    })
  }

  say(line: Line): Promise<void> {
    this.open()
    const { words } = this.speaker(line)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const shown = el('span', '', still ? line.text : ''), rest = el('span', 'unsaid', still ? '' : line.text)
    const next = el('button', 'next'); next.type = 'button'; next.setAttribute('aria-label', 'Continue')
    words.append(shown, rest)
    this.box.append(next)
    next.focus({ preventScroll: true })
    let n = shown.textContent!.length
    const reveal = (to: number) => { n = to; shown.textContent = line.text.slice(0, n); rest.textContent = line.text.slice(n); next.classList.toggle('ready', n >= line.text.length) }
    const tick = setInterval(() => { if (n < line.text.length) reveal(n + 1); else clearInterval(tick) }, 18)
    reveal(n)
    return new Promise((resolve) => {
      this.box.onclick = () => {
        if (n < line.text.length) { reveal(line.text.length); return }
        clearInterval(tick); this.close(); resolve()
      }
    })
  }

  choose(options: string[]): Promise<number> {
    // Keep the last words in view while the player decides.
    clearTimeout(this.closeTimer)
    this.box.hidden = false
    this.box.onclick = null
    this.box.querySelector('.next')?.remove()
    this.box.querySelector('.choices')?.remove()
    const list = el('div', 'choices')
    this.box.append(list)
    return new Promise((resolve) => {
      options.forEach((text, i) => {
        const b = el('button', '', text); b.type = 'button'
        b.onclick = (e) => { e.stopPropagation(); list.remove(); this.close(); resolve(i) }
        list.append(b)
      })
      ;(list.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true })
    })
  }

  private speaker(line: Line) {
    this.box.replaceChildren()
    const words = el('p', line.speaker ? 'words' : 'words narration')
    const face = line.speaker ? this.hooks.portrait(line.speaker) : null
    if (face) { face.className = 'portrait'; this.box.append(face) }
    if (line.speaker) this.box.append(el('h2', '', line.speaker))
    this.box.append(words)
    return { words }
  }
  private open(): void { clearTimeout(this.closeTimer); this.box.hidden = false }
  /** Closing waits a moment, so a run of lines does not flicker. */
  private close(): void { clearTimeout(this.closeTimer); this.box.onclick = null; this.closeTimer = window.setTimeout(() => { this.box.hidden = true; this.box.replaceChildren() }, 60) }

  toggleSound(): void { this.muted = !this.muted; this.labelSound(); this.hooks.mute(this.muted) }
  private labelSound(): void { this.soundButton.textContent = this.muted ? this.content.game.soundOff : this.content.game.soundOn }
  sound(key: string, at?: Entity): void { this.hooks.sound(key, at) }

  toast(text: string): void {
    const t = el('p', '', text)
    this.toasts.append(t)
    setTimeout(() => t.remove(), 3400)
  }
  bark(e: Entity, text: string): void {
    for (const [n, who] of this.barks) if (who === e) { n.remove(); this.barks.delete(n) }
    const b = el('p', 'bark', text)
    this.root.prepend(b)
    this.barks.set(b, e)
    setTimeout(() => { b.remove(); this.barks.delete(b) }, 2800)
  }
  /** Keep captions over their owners. */
  follow(): void {
    for (const [n, e] of this.barks) { const p = this.hooks.above(e); n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)` }
  }

  objective(text: string): void { this.goal.textContent = text; this.goal.hidden = !text }
  inventory(items: string[]): void {
    this.items = items
    this.satchel.textContent = items.length ? `${this.content.game.satchel} (${items.length})` : this.content.game.satchel
  }
  private openSatchel(): void {
    if (this.root.querySelector('.modal:not([hidden])')) return
    const page = el('section', 'bag modal'), close = () => { page.remove(); this.satchel.focus({ preventScroll: true }) }
    page.append(el('h2', '', this.content.game.satchel))
    if (!this.items.length) page.append(el('p', '', this.content.game.satchelEmpty))
    for (const item of this.items) {
      const def = Object.values(this.content.entities).find((d) => d.item === item)
      const b = el('button', 'item'), text = el('span'); b.type = 'button'
      const icon = def ? this.hooks.icon(def.id) : null
      if (icon) b.append(icon)
      text.append(el('strong', '', def?.name ?? item), el('span', '', def?.description ?? ''))
      b.append(text)
      b.onclick = () => { page.remove(); this.hooks.useItem(item) }
      page.append(b)
    }
    const x = el('button', 'quiet', 'Close'); x.type = 'button'; x.onclick = close
    page.append(x)
    page.onkeydown = (e) => { if (e.key === 'Escape') close() }
    this.root.append(page)
    ;(page.querySelector('button') as HTMLElement).focus({ preventScroll: true })
  }

  finish(title: string, text: string): void {
    clearTimeout(this.closeTimer)
    this.box.hidden = true
    const page = el('section', 'title ending modal'), b = el('button', '', this.content.game.restart)
    b.type = 'button'
    b.onclick = () => this.hooks.restart()
    page.append(el('h1', '', title), el('p', '', text), b)
    this.root.append(page)
    b.focus({ preventScroll: true })
  }
  fail(message: string): void { this.root.append(el('p', 'fail modal', message)) }
}
