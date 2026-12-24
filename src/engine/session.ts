// One playthrough: world, script and player wired together. Needs no browser.
import type { Content, EventName, Facing } from './content'
import { Player } from './player'
import { Script, type Exchange, type Host, type Line } from './script'
import { World, facingTo, type Entity, type SavedEntity, type TiledMap, type TiledTileset } from './world'

export interface Interface {
  say(line: Line): Promise<void>
  choose(options: string[]): Promise<number>
  toast(text: string): void
  bark(e: Entity, text: string): void
  /** A sound, and whoever makes it; none for sounds without a place. */
  sound(key: string, at?: Entity): void
  /** The end card; with `onward`, it leads to the next scene instead of to a new game. */
  finish(title: string, text: string, onward?: boolean): void
  inventory(items: string[]): void
  objective(text: string): void
}
/** Without a `scene`, the first one. Without a `world`, the scene has yet to begin. */
export interface Save { version: 1; scene?: string; items: string[]; story: string; world?: Record<string, SavedEntity> }

export class Session implements Host {
  readonly world: World
  readonly script: Script
  readonly player: Player
  finished = false
  /** Set once a script has sent the player on: what the next scene begins with. */
  onward: Save | null = null
  private next = ''
  private carried: string[] = []
  private exchanged: Exchange[] = [] // not shown to the player yet
  private timers: { left: number; done: () => void }[] = []

  constructor(readonly content: Content, readonly scene: string, map: TiledMap, tileset: TiledTileset, private readonly ui: Interface, private readonly saved: (s: Save) => void = () => {}) {
    this.world = new World(map, tileset, content.entities)
    this.world.onStep = (e, ground) => {
      const steps = e.def.steps, own = `${steps}_${ground}`
      if (steps) this.ui.sound(content.sounds[own] ? own : steps, e)
    }
    this.script = new Script(content.story, this, scene)
    this.world.get(content.game.player).speed = content.game.walkSpeed
    this.player = new Player(this.world, this.world.get(content.game.player), {
      busy: () => this.finished || this.script.busy,
      canInteract: (e) => this.script.handles(e.def.id, 'on_interact'),
      send: (e, event) => { void this.send(e, event) },
    })
  }

  private async send(e: Entity, event: EventName): Promise<void> {
    if (!this.script.handles(e.def.id, event)) return
    await this.script.send(e.def.id, event, e.id)
    if (this.next && !this.onward) this.saved(this.onward = { version: 1, scene: this.next, items: this.carried, story: this.script.save() })
    this.checkpoint()
  }
  checkpoint(): void {
    if (!this.finished && !this.script.busy) this.saved({ version: 1, scene: this.scene, items: this.carried, story: this.script.save(), world: this.world.save() })
  }

  async start(): Promise<void> {
    for (const e of this.world.entities.values()) await this.send(e, 'on_start')
    this.player.lookAround()
  }
  restore(s: Save): void {
    this.carried = s.items
    this.script.restore(s.story)
    if (!s.world) { void this.start(); return }
    this.world.restore(s.world)
    this.player.lookAround()
  }
  useItem(item: string): void {
    const def = Object.values(this.content.entities).find((d) => d.item === item)
    if (def && !this.script.busy) void this.script.send(def.id, 'on_use').then(() => this.checkpoint())
  }

  update(dt: number): void {
    const due = this.timers.filter((t) => (t.left -= dt) <= 0)
    this.timers = this.timers.filter((t) => t.left > 0)
    for (const t of due) t.done()
    this.world.update(dt)
    this.player.update()
  }

  // What scripts can do
  say(line: Line) {
    this.player.halt()
    const items = this.exchanged, heard = this.content.game.sounds
    if (!items.length) return this.ui.say(line)
    this.exchanged = []
    const sound = items.some((e) => e.gained) ? heard?.taken : heard?.dropped
    if (sound) this.ui.sound(sound)
    return this.ui.say({ ...line, items })
  }
  async settle() {
    if (this.finished) this.exchanged = [] // the ending is already on screen
    else if (this.exchanged.length) await this.say({ text: '' })
  }
  choose(options: string[]) { this.player.halt(); return this.ui.choose(options) }
  toast(text: string) { this.ui.toast(text) }
  bark(id: string, text: string) { this.ui.bark(this.world.get(id), text) }
  /** The entity's own sound, or else a shared one. */
  play(id: string, sound: string) {
    const e = this.world.get(id), own = `${e.def.id}/${sound}`
    this.ui.sound(this.content.sounds[own] ? own : sound, e)
  }
  setState(id: string, state: string) { this.world.setState(id, state) }
  getState(id: string) { return this.world.get(id).state }
  countState(type: string, state: string) { return [...this.world.entities.values()].filter((e) => e.def.id === type && e.state === state).length }
  show(id: string, visible: boolean) { this.world.get(id).visible = visible }
  face(id: string, dir: Facing | 'player') {
    const e = this.world.get(id)
    e.facing = dir === 'player' ? facingTo(e, this.player.self) : dir
  }
  walkTo(id: string, marker: string) {
    const to = this.world.markers.get(marker)
    if (!to) throw new Error(`No marker called "${marker}" on this map`)
    this.player.halt()
    return this.world.walk(id, to)
  }
  wait(seconds: number) { this.player.halt(); return new Promise<void>((done) => { this.timers.push({ left: seconds, done }) }) }
  finish(title: string, text: string) { this.finished = true; this.player.halt(); this.ui.finish(title, text) }
  travel(scene: string, title: string, text: string) { this.next = scene; this.finished = true; this.player.halt(); this.ui.finish(title, text, true) }
  inventoryChanged(items: string[]) {
    for (const item of this.carried) if (!items.includes(item)) this.exchanged.push({ item, gained: false })
    for (const item of items) if (!this.carried.includes(item)) this.exchanged.push({ item, gained: true })
    this.carried = items
    this.ui.inventory(items)
  }
  objectiveChanged(text: string) { this.ui.objective(text) }
}
