// Everything drawn with HTML on top of the world.
import { CHANNELS, LOOKS, PACE, type Channel, type Content, type Look, type Settings } from './content'
import type { Exchange, Line } from './script'
import type { Interface } from './session'
import type { Entity } from './world'

export interface UiHooks {
  portrait(name: string): HTMLCanvasElement | null
  icon(entityId: string): HTMLCanvasElement | null
  above(e: Entity): { x: number; y: number }
  useItem(item: string): void
  restart(): void
  /** Resolves once the next scene is on screen. */
  travel(): Promise<void>
  sound(key: string, at?: Entity): void
  volume(channel: Channel, volume: number): void
  pace(percent: number): void
  look(look: Look): void
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text) n.textContent = text
  return n
}
/** Simple line drawings on a 24 by 24 grid. */
const icon = (path: string) => {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path')
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true')
  p.setAttribute('d', path); svg.append(p)
  return svg
}
const COG = (() => {
  const teeth = 8, at = (r: number, a: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`
  const rim = Array.from({ length: teeth }, (_, i) => { const a = (i / teeth) * Math.PI * 2; return [at(7, a - 0.27), at(9.6, a - 0.17), at(9.6, a + 0.17), at(7, a + 0.27)].join('L') })
  return `M${rim.join('L')}ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z`
})()
const SATCHEL = 'M8 8V6.5a4 4 0 0 1 8 0V8M4.5 8h15l1 11.5h-17ZM4.5 8c0 4 3 6 7.5 6s7.5-2 7.5-6M12 12.5v3'

const inside = (n: HTMLElement, e: MouseEvent) => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom }

export class Ui implements Interface {
  hooks!: UiHooks
  private readonly goal = el('p', 'goal')
  private readonly satchel = el('button', 'icon satchel')
  private readonly count = el('span', 'count')
  private readonly settings = el('button', 'icon settings')
  private readonly toasts = el('div', 'toasts')
  private readonly barks = new Map<HTMLElement, Entity>()
  private readonly box = el('section', 'box modal')
  private items: string[] = []
  private closeTimer = 0

  constructor(private readonly root: HTMLElement, private readonly content: Content, private readonly chosen: Settings) {
    this.toasts.setAttribute('role', 'status')
    this.box.hidden = true
    this.goal.hidden = true
    this.satchel.type = this.settings.type = 'button'
    this.satchel.append(icon(SATCHEL), this.count)
    this.satchel.onclick = (e) => this.openSatchel(e.detail === 0)
    this.settings.append(icon(COG))
    this.settings.setAttribute('aria-label', content.game.settings.title)
    this.settings.onclick = (e) => this.openSettings(e.detail === 0)
    root.append(this.goal, this.satchel, this.settings, this.toasts, this.box)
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
    words.hidden = !line.text
    for (const e of line.items ?? []) this.box.append(this.exchange(e))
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

  /** A press outside the words counts as a press on them. A question waits for its answer. */
  pressOutside(): void { this.box.onclick?.(new PointerEvent('click')) }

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

  private exchange({ item, gained }: Exchange): HTMLElement {
    const { def, picture } = this.item(item), card = el('div', gained ? 'exchange' : 'exchange lost'), text = el('span')
    if (picture) card.append(picture)
    text.append(el('small', '', gained ? this.content.game.taken : this.content.game.dropped), el('strong', '', def?.name ?? item))
    card.append(text)
    return card
  }
  private item(item: string) {
    const def = Object.values(this.content.entities).find((d) => d.item === item)
    return { def, picture: def ? this.hooks.icon(def.id) : null }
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

  /** A window over the game. Closes with its button, with Escape, or with a press anywhere outside it. */
  private dialog(title: string, opener: HTMLElement, byKeyboard: boolean): { page: HTMLDialogElement; open(): void } {
    const page = el('dialog', 'bag modal'), h = el('h2', '', title)
    h.id = 'dialog-title'
    page.setAttribute('aria-labelledby', h.id)
    page.append(h)
    let outside = false // where the press began, so that dragging a slider past the edge does not count
    page.onpointerdown = (e) => { outside = e.target === page && !inside(page, e) }
    page.onclick = (e) => { if (outside && e.target === page && !inside(page, e)) page.close() }
    page.onclose = () => {
      page.remove()
      // Back to whatever was waiting; after a tap let go, so that Space goes back to using things.
      const under = this.root.querySelector<HTMLElement>('.modal:not([hidden]) button')
      if (under) under.focus({ preventScroll: true }); else if (byKeyboard) opener.focus({ preventScroll: true }); else opener.blur()
    }
    const open = () => {
      const x = el('button', 'quiet', this.content.game.close); x.type = 'button'; x.onclick = () => page.close()
      page.append(x)
      this.root.append(page)
      page.showModal()
    }
    return { page, open }
  }
  private openSettings(byKeyboard: boolean): void {
    const words = this.content.game.settings, tabs = el('div', 'tabs'), { page, open } = this.dialog(words.title, this.settings, byKeyboard)
    tabs.setAttribute('role', 'tablist')
    page.append(tabs)
    // One entry per tab.
    const panels = [{ name: words.sound, panel: this.soundPanel() }, { name: words.movement, panel: this.movementPanel() }, { name: words.picture, panel: this.picturePanel() }].map(({ name, panel }, i) => {
      const tab = el('button', 'tab', name); tab.type = 'button'; tab.id = `tab-${i}`
      tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', `panel-${i}`)
      panel.id = `panel-${i}`; panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', tab.id)
      tab.onclick = () => select(i)
      tabs.append(tab); page.append(panel)
      return { tab, panel }
    })
    const select = (n: number) => panels.forEach(({ tab, panel }, i) => { tab.setAttribute('aria-selected', String(i === n)); panel.hidden = i !== n })
    select(0)
    open()
  }
  private slider(name: string, range: { min: number; max: number; step: number }, value: number, set: (v: number) => void, done?: () => void): HTMLElement {
    const row = el('label', 'slider'), slide = el('input'), shown = el('output')
    slide.type = 'range'; slide.min = String(range.min); slide.max = String(range.max); slide.step = String(range.step); slide.value = String(value)
    const show = () => { shown.textContent = `${slide.value}%`; slide.style.setProperty('--at', `${((Number(slide.value) - range.min) / (range.max - range.min)) * 100}%`) }
    show()
    slide.oninput = () => { show(); set(Number(slide.value)) }
    if (done) slide.onchange = done
    row.append(el('span', '', name), slide, shown)
    return row
  }
  private soundPanel(): HTMLElement {
    const panel = el('div'), { settings, sounds } = this.content.game
    // Music and ambient are heard as they change; an effect has to happen first.
    const sample = () => { if (sounds?.taken) this.hooks.sound(sounds.taken) }
    for (const c of CHANNELS) panel.append(this.slider(settings[c], { min: 0, max: 100, step: 5 }, this.chosen.volumes[c], (v) => { this.chosen.volumes[c] = v; this.hooks.volume(c, v) }, c === 'effects' ? sample : undefined))
    return panel
  }
  private movementPanel(): HTMLElement {
    const panel = el('div')
    panel.append(this.slider(this.content.game.settings.walkSpeed, PACE, this.chosen.pace, (v) => { this.chosen.pace = v; this.hooks.pace(v) }))
    return panel
  }
  private picturePanel(): HTMLElement {
    const panel = el('div', 'looks'), words = this.content.game.settings
    for (const look of LOOKS) {
      const row = el('label', 'look'), pick = el('input')
      pick.type = 'radio'; pick.name = 'look'; pick.checked = look === this.chosen.look
      pick.onchange = () => { this.chosen.look = look; this.hooks.look(look) }
      row.append(pick, el('span', '', words.looks[look]))
      panel.append(row)
    }
    return panel
  }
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
    this.count.textContent = items.length ? String(items.length) : ''
    this.satchel.setAttribute('aria-label', items.length ? `${this.content.game.satchel} (${items.length})` : this.content.game.satchel)
  }
  private openSatchel(byKeyboard: boolean): void {
    if (this.root.querySelector('.modal:not([hidden])')) return
    const { page, open } = this.dialog(this.content.game.satchel, this.satchel, byKeyboard)
    if (!this.items.length) page.append(el('p', '', this.content.game.satchelEmpty))
    for (const item of this.items) {
      const { def, picture } = this.item(item)
      const b = el('button', 'item'), text = el('span'); b.type = 'button'
      if (picture) b.append(picture)
      text.append(el('strong', '', def?.name ?? item), el('span', '', def?.description ?? ''))
      b.append(text)
      b.onclick = () => { page.close(); this.hooks.useItem(item) }
      page.append(b)
    }
    open()
  }

  finish(title: string, text: string, onward = false): void {
    clearTimeout(this.closeTimer)
    this.box.hidden = true
    const page = el('section', 'title ending modal'), b = el('button', '', onward ? this.content.game.onward : this.content.game.restart)
    b.type = 'button'
    b.onclick = async () => {
      if (!onward) { this.hooks.restart(); return }
      b.disabled = true
      try { await this.hooks.travel() } catch (e) { console.error(e); b.disabled = false; return } // press again to retry
      page.classList.add('gone'); setTimeout(() => page.remove(), 700)
    }
    page.append(el('h1', '', title), el('p', '', text), b)
    this.root.append(page)
    b.focus({ preventScroll: true })
  }
  fail(message: string): void { this.root.append(el('p', 'fail modal', message)) }
}
