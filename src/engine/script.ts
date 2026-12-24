// Runs Ink. This is the only file that knows which script language is in use.
import { Story } from 'inkjs'
import type { EventName, Facing } from './content'

/** An item that came or went. */
export interface Exchange { item: string; gained: boolean }
export interface Line { speaker?: string; text: string; items?: Exchange[] }

/** What scripts may ask of the game. Anything that returns a promise holds the script until done. */
export interface Host {
  say(line: Line): Promise<void>
  choose(options: string[]): Promise<number>
  /** Shows items that changed hands with no words to go with them. */
  settle(): Promise<void>
  toast(text: string): void
  bark(id: string, text: string): void
  play(id: string, sound: string): void
  setState(id: string, state: string): void
  getState(id: string): string
  countState(type: string, state: string): number
  show(id: string, visible: boolean): void
  face(id: string, dir: Facing | 'player'): void
  walkTo(id: string, marker: string): Promise<void>
  wait(seconds: number): Promise<void>
  finish(title: string, text: string): void
  travel(scene: string, title: string, text: string): void
  /** Script-owned state the interface displays. */
  inventoryChanged(items: string[]): void
  objectiveChanged(text: string): void
}

export class Script {
  private readonly story: Story
  private actions: (() => void | Promise<void>)[] = []
  private queue: Promise<void> = Promise.resolve()
  private pending = 0

  constructor(compiled: string, private readonly host: Host, private readonly scene: string) {
    const s = (this.story = new Story(compiled))
    s.onError = (message: string) => { throw new Error(message) }
    // Actions run in the order written, never during Ink's look-ahead. They take effect at once,
    // so the next line of script can ask about them, unless a wait or walk is still to finish.
    const act = (name: string, fn: (...a: never[]) => void | Promise<void>) =>
      s.BindExternalFunction(name, (...a: unknown[]) => {
        const run = () => fn(...(a as never[]))
        const held = this.actions.length ? undefined : run()
        if (held) this.actions.push(() => held)
        else if (this.actions.length) this.actions.push(run)
      }, false)
    act('toast', (t: string) => host.toast(t))
    act('bark', (id: string, t: string) => host.bark(id, t))
    act('play', (id: string, sound: string) => host.play(id, sound))
    act('set_state', (id: string, st: string) => host.setState(id, st))
    act('show', (id: string) => host.show(id, true))
    act('hide', (id: string) => host.show(id, false))
    act('face', (id: string, dir: Facing | 'player') => host.face(id, dir))
    act('walk_to', (id: string, marker: string) => host.walkTo(id, marker))
    act('wait', (n: number) => host.wait(n))
    act('finish', (title: string, t: string) => host.finish(title, t))
    act('travel', (scene: string, title: string, t: string) => host.travel(scene, title, t))
    s.BindExternalFunction('state', (id: string) => host.getState(id), true)
    s.BindExternalFunction('count_state', (type: string, st: string) => host.countState(type, st), true)
    s.variablesState.$('scene', scene)
    s.ObserveVariable('inventory', () => host.inventoryChanged(this.inventory()))
    s.ObserveVariable('objective', (_: string, v: unknown) => host.objectiveChanged(String(v)))
  }

  get busy(): boolean { return this.pending > 0 }

  handles(type: string, event: EventName): boolean {
    const knot = this.story.mainContentContainer.namedContent.get(type) as { namedContent?: Map<string, unknown> } | undefined
    return !!knot?.namedContent?.has(event)
  }

  /** Queue an event for an entity type; `self` is the instance on the map. */
  send(type: string, event: EventName, self = type): Promise<void> {
    if (!this.handles(type, event)) return Promise.resolve()
    this.pending++
    const run = this.queue.then(() => this.run(`${type}.${event}`, self)).finally(() => { this.pending-- })
    this.queue = run.catch(() => {})
    return run
  }

  private async run(path: string, self: string): Promise<void> {
    const s = this.story
    s.variablesState.$('self', self)
    s.ChoosePathString(path)
    for (;;) {
      while (s.canContinue) {
        const text = (s.Continue() ?? '').trim()
        await this.flush()
        if (text) await this.host.say(parseLine(text))
      }
      await this.host.settle()
      if (!s.currentChoices.length) return
      const pick = await this.host.choose(s.currentChoices.map((c) => c.text))
      s.ChooseChoiceIndex(pick)
    }
  }

  private async flush(): Promise<void> {
    const todo = this.actions
    this.actions = []
    for (const a of todo) await a()
  }

  inventory(): string[] {
    const v = this.story.variablesState.$('inventory') as { orderedItems?: { Key: { itemName: string | null } }[] } | undefined
    return (v?.orderedItems ?? []).map((i) => i.Key.itemName ?? '')
  }
  objective(): string { return String(this.story.variablesState.$('objective') ?? '') }

  save(): string { return this.story.state.ToJson() }
  restore(json: string): void {
    this.story.state.LoadJson(json)
    this.story.variablesState.$('scene', this.scene)
    this.host.inventoryChanged(this.inventory())
    this.host.objectiveChanged(this.objective())
  }
}

/** "Name: words" is speech; anything else is narration. */
export function parseLine(text: string): Line {
  const m = /^([A-Z][\p{L}' -]{0,28}):\s+(.+)$/su.exec(text)
  return m ? { speaker: m[1]!, text: m[2]! } : { text }
}
