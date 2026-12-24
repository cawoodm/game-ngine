// The game world without any rendering: what is where, what blocks, what moves.
import type { EntityDef, EntityState, Facing } from './content'

export interface TiledMap {
  width: number
  height: number
  tilewidth: number
  tileheight: number
  layers: { type: string; data?: number[]; objects?: TiledObject[] }[]
}
export interface TiledObject { id: number; name?: string; type?: string; class?: string; x: number; y: number; width?: number; height?: number; properties?: { name: string; value: unknown }[] }
export interface TiledTileset { firstgid?: number; tiles?: { id: number; properties?: { name: string; value: unknown }[] }[] }

export interface Entity {
  id: string
  def: EntityDef
  /** Tile position of the footprint's top-left corner. Tiled coordinates: y grows downwards. */
  x: number
  y: number
  w: number
  h: number
  /** Smooth position while stepping between tiles. */
  px: number
  py: number
  facing: Facing
  state: string
  visible: boolean
  moving: boolean
  speed: number
  arrive?: () => void
}
export type SavedEntity = Pick<Entity, 'x' | 'y' | 'facing' | 'state' | 'visible'>

export const STEP: Record<Facing, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }
const GID = 0x1fffffff

export class World {
  readonly entities = new Map<string, Entity>()
  readonly markers = new Map<string, { x: number; y: number }>()
  readonly width: number
  readonly height: number
  /** What the ground is, for footsteps: the `step` property of the topmost tile that has one. */
  private readonly ground = new Map<number, string>()
  private readonly walls: Uint8Array
  onStep: (e: Entity, ground: string) => void = () => {}

  constructor(map: TiledMap, tileset: TiledTileset, private readonly defs: Record<string, EntityDef>, firstgid = 1) {
    this.width = map.width
    this.height = map.height
    this.walls = new Uint8Array(map.width * map.height)
    const solid = new Set((tileset.tiles ?? []).filter((t) => t.properties?.some((p) => p.name === 'solid' && p.value === true)).map((t) => t.id + firstgid))
    const steps = new Map((tileset.tiles ?? []).flatMap((t) => t.properties?.filter((p) => p.name === 'step').map((p) => [t.id + firstgid, String(p.value)] as const) ?? []))
    const stands = new Map((tileset.tiles ?? []).flatMap((t) => t.properties?.filter((p) => p.name === 'entity').map((p) => [t.id + firstgid, String(p.value)] as const) ?? []))
    for (const layer of map.layers) {
      layer.data?.forEach((gid, i) => { if (solid.has(gid & GID)) this.walls[i] = 1; const step = steps.get(gid & GID); if (step) this.ground.set(i, step)
        // A tile can stand for an entity, so that every lit window drawn on the map gives light.
        const type = stands.get(gid & GID), x = i % map.width, y = Math.floor(i / map.width)
        if (type) this.place({ id: 0, name: `${type}@${x},${y}`, type, x: x * map.tilewidth, y: y * map.tileheight }, map)
      })
      for (const o of layer.objects ?? []) this.place(o, map)
    }
  }

  private place(o: TiledObject, map: TiledMap): void {
    const type = o.type || o.class || ''
    const x = Math.floor(o.x / map.tilewidth), y = Math.floor(o.y / map.tileheight)
    if (type === 'marker') { this.markers.set(o.name!, { x, y }); return }
    const def = this.defs[type]
    if (!def) throw new Error(`Map object ${o.id} uses unknown entity "${type}"`)
    const prop = (n: string) => o.properties?.find((p) => p.name === n)?.value as string | undefined
    const id = o.name || type
    this.entities.set(id, {
      id, def, x, y, px: x, py: y,
      w: Math.max(1, Math.round((o.width ?? 0) / map.tilewidth)), h: Math.max(1, Math.round((o.height ?? 0) / map.tileheight)),
      facing: (prop('facing') as Facing) ?? 'down', state: prop('state') ?? def.state ?? '', visible: !def.hidden, moving: false, speed: 3.2,
    })
  }

  get(id: string): Entity {
    const e = this.entities.get(id)
    if (!e) throw new Error(`No entity called "${id}" on this map`)
    return e
  }
  /** Definition with the current state's overrides applied. */
  look(e: Entity): EntityState { return e.state ? { ...e.def, ...e.def.states?.[e.state] } : e.def }

  setState(id: string, state: string): void {
    const e = this.get(id)
    if (!e.def.states?.[state]) throw new Error(`"${id}" has no state "${state}"`)
    e.state = state
  }

  covers(e: Entity, x: number, y: number): boolean { return x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h }
  at(x: number, y: number): Entity[] { return [...this.entities.values()].filter((e) => e.visible && this.covers(e, x, y)) }
  wall(x: number, y: number): boolean { return x < 0 || y < 0 || x >= this.width || y >= this.height || this.walls[y * this.width + x] === 1 }
  blocked(x: number, y: number, mover?: Entity): boolean { return this.wall(x, y) || this.at(x, y).some((e) => e !== mover && !!this.look(e).solid) }

  distance(a: Entity, b: Entity): number {
    const dx = Math.max(b.x - a.x, a.x - (b.x + b.w - 1), 0), dy = Math.max(b.y - a.y, a.y - (b.y + b.h - 1), 0)
    return Math.max(dx, dy)
  }

  /** Begin a one-tile step. The tile is claimed at once, so nobody else can enter it. */
  step(e: Entity, dir: Facing, arrive?: () => void): boolean {
    if (e.moving) return false
    e.facing = dir
    const [dx, dy] = STEP[dir]
    if (this.blocked(e.x + dx, e.y + dy, e)) return false
    e.x += dx; e.y += dy; e.moving = true; e.arrive = arrive
    this.onStep(e, this.ground.get(e.y * this.width + e.x) ?? '')
    return true
  }

  update(dt: number): void {
    for (const e of this.entities.values()) {
      if (!e.moving) continue
      const d = e.speed * dt
      const toward = (v: number, t: number) => (Math.abs(t - v) <= d ? t : v + Math.sign(t - v) * d)
      e.px = toward(e.px, e.x); e.py = toward(e.py, e.y)
      if (e.px !== e.x || e.py !== e.y) continue
      e.moving = false
      const done = e.arrive
      e.arrive = undefined
      done?.()
    }
  }

  /** Shortest walk for `e` to a tile accepted by `goal`, as directions. Null when there is none. */
  path(e: Entity, goal: (x: number, y: number) => boolean): Facing[] | null {
    const key = (x: number, y: number) => y * this.width + x
    const from = new Map<number, { prev: number; dir: Facing } | null>([[key(e.x, e.y), null]])
    const queue: [number, number][] = [[e.x, e.y]]
    for (let q = 0; q < queue.length; q++) {
      const [x, y] = queue[q]!
      if (goal(x, y)) {
        const out: Facing[] = []
        for (let s = from.get(key(x, y)); s; s = from.get(s.prev)) out.unshift(s.dir)
        return out
      }
      for (const dir of Object.keys(STEP) as Facing[]) {
        const nx = x + STEP[dir][0], ny = y + STEP[dir][1]
        if (from.has(key(nx, ny)) || this.blocked(nx, ny, e)) continue
        from.set(key(nx, ny), { prev: key(x, y), dir })
        queue.push([nx, ny])
      }
    }
    return null
  }

  /** Scripted walk; resolves on arrival, or where the way is blocked. */
  walk(id: string, to: { x: number; y: number }): Promise<void> {
    const e = this.get(id)
    return new Promise((resolve) => {
      const next = () => {
        const dir = this.path(e, (x, y) => x === to.x && y === to.y)?.[0]
        if (!dir || !this.step(e, dir, next)) resolve()
      }
      next()
    })
  }

  save(): Record<string, SavedEntity> {
    return Object.fromEntries([...this.entities].map(([id, { x, y, facing, state, visible }]) => [id, { x, y, facing, state, visible }]))
  }
  restore(saved: Record<string, SavedEntity>): void {
    for (const [id, s] of Object.entries(saved)) {
      const e = this.entities.get(id)
      if (!e) continue
      if (s.state && !e.def.states?.[s.state]) continue
      Object.assign(e, s, { px: s.x, py: s.y, moving: false, arrive: undefined })
    }
  }
}

export function facingTo(from: Entity, to: { x: number; y: number; w?: number; h?: number }): Facing {
  const dx = to.x + ((to.w ?? 1) - 1) / 2 - from.x, dy = to.y + ((to.h ?? 1) - 1) / 2 - from.y
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}
