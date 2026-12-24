// Turns intentions (run, steer, go there) into steps, and steps into events.
import type { EventName, Facing } from './content'
import { facingTo, type Entity, type World } from './world'

export interface PlayerHooks {
  busy(): boolean
  send(e: Entity, event: EventName): void
  canInteract(e: Entity): boolean
}

export class Player {
  private heading: Facing | null = null
  private route: Facing[] = []
  private target: Entity | null = null
  private readonly nearby = new Set<string>()

  constructor(private readonly world: World, readonly self: Entity, private readonly hooks: PlayerHooks) { self.speed = 5 }

  /** Keep walking one way until stopped or blocked. */
  go(dir: Facing): void { this.route = []; this.target = null; this.heading = dir }
  halt(): void { this.route = []; this.target = null; this.heading = null }
  get idle(): boolean { return !this.self.moving && !this.heading && !this.route.length && !this.target }

  /** Walk to a tile, or up to whatever stands on it and use that. */
  goTo(x: number, y: number): boolean {
    const w = this.world, me = this.self
    const thing = w.at(x, y).find((e) => e !== me && this.hooks.canInteract(e)) ?? null
    const beside = (a: number, b: number) => {
      const t = thing!, dx = Math.max(t.x - a, a - (t.x + t.w - 1), 0), dy = Math.max(t.y - b, b - (t.y + t.h - 1), 0)
      return dx + dy === 1
    }
    const route = w.path(me, thing ? beside : (a, b) => a === x && b === y)
    if (!route) return false
    this.heading = null; this.route = route; this.target = thing
    return true
  }

  interactAhead(): void {
    const me = this.self, d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[me.facing] as [number, number]
    const e = this.world.at(me.x + d[0], me.y + d[1]).find((o) => this.hooks.canInteract(o))
    if (e) this.use(e)
  }

  private use(e: Entity): void {
    this.halt()
    this.self.facing = facingTo(this.self, e)
    this.hooks.send(e, 'on_interact')
  }

  /** Called every frame; starts the next step when the last one is done. */
  update(): void {
    const me = this.self
    if (me.moving) return
    if (this.hooks.busy()) return
    if (this.route.length) {
      const dir = this.route[0]!
      if (this.step(dir)) this.route.shift()
      else this.halt()
      return
    }
    if (this.target) { this.use(this.target); return }
    if (!this.heading) return
    const dir = this.heading
    if (this.step(dir)) return
    this.halt()
    this.interactAhead()
  }

  private step(dir: Facing): boolean {
    const before = this.world.at(this.self.x, this.self.y)
    return this.world.step(this.self, dir, () => this.arrived(before))
  }

  private arrived(before: Entity[]): void {
    const me = this.self, now = this.world.at(me.x, me.y)
    for (const e of before) if (e !== me && !now.includes(e)) this.hooks.send(e, 'on_leave')
    for (const e of now) if (e !== me && !before.includes(e)) this.hooks.send(e, 'on_enter')
    this.lookAround()
  }

  /** Fire on_near once per approach. */
  lookAround(): void {
    for (const e of this.world.entities.values()) {
      if (!e.def.near || e === this.self) continue
      const near = e.visible && this.world.distance(this.self, e) <= e.def.near
      if (near && !this.nearby.has(e.id)) { this.nearby.add(e.id); this.hooks.send(e, 'on_near') }
      else if (!near) this.nearby.delete(e.id)
    }
  }
}
