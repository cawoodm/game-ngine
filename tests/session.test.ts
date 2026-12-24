import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { loadContent } from '../tools/content'
import { Session, type Save } from '../src/engine/session'

const content = loadContent('content')
const read = (f: string, scene = content.game.map) => JSON.parse(readFileSync(`content/maps/${scene}/${f}`, 'utf8'))

/** Plays the real game with a scripted reader: `prefer` picks choices by their text. */
function play(prefer: string[] = [], scene = content.game.map) {
  const sounds: string[] = [], log: string[] = [], toasts: string[] = [], shown: string[] = []
  const seen = { items: [] as string[], objective: '', ending: '' }
  let last: Save | undefined
  const s = new Session(content, scene, read('map.tmj', scene), read('tiles.tsj', scene), {
    say: async (l) => { log.push(l.speaker ? `${l.speaker}: ${l.text}` : l.text); for (const e of l.items ?? []) shown.push(`${e.gained ? '+' : '-'}${e.item} | ${l.text}`) },
    choose: async (o) => { const i = o.findIndex((t) => prefer.some((p) => t.includes(p))); return i < 0 ? 0 : i },
    sound: (key) => { sounds.push(key) },
    toast: (t) => { toasts.push(t) }, bark: (e, t) => { log.push(`(${e.id}) ${t}`) },
    finish: (t) => { seen.ending = t }, inventory: (i) => { seen.items = i }, objective: (t) => { seen.objective = t },
  }, (save) => { last = save })
  const settle = async () => {
    for (let quiet = 0, n = 0; quiet < 3; n++) {
      if (n > 4000) throw new Error('never settled')
      s.update(0.05); await new Promise((r) => setImmediate(r))
      quiet = s.script.busy || (!s.finished && !s.player.idle) ? 0 : quiet + 1
    }
  }
  // Narration on the way stops the walk, as it does for a real player, so tap again until there.
  const visit = async (id: string) => {
    const e = s.world.get(id), me = s.player.self
    const there = () => Math.abs(me.x - e.x) + Math.abs(me.y - e.y) <= e.w
    for (let tries = 0; tries === 0 || (!there() && tries < 3); tries++) { expect(s.player.goTo(e.x, e.y), `no way to ${id}`).toBe(true); await settle() }
  }
  return { s, sounds, log, toasts, shown, seen, settle, visit, save: () => last! }
}
const LAMPS = ['lamp_quay', 'lamp_bridge', 'lamp_inn', 'lamp_square', 'lamp_wall']

async function toCellar(g: ReturnType<typeof play>) {
  await g.s.start(); await g.settle()
  for (const l of LAMPS) await g.visit(l)
  for (const id of ['tobias', 'pip', 'brandt', 'ledger_page', 'vey', 'cellar_door']) await g.visit(id)
}

describe('the story', () => {
  test('can be finished honestly', async () => {
    const g = play(['Hand over'])
    await toCellar(g)
    expect(g.s.world.get('osric').visible).toBe(true)
    expect(g.seen.items).toEqual(['LedgerPage'])
    await g.visit('brandt')
    expect(g.seen.ending).toBe('The lamps stay lit')
  })
  test('can be finished dishonestly', async () => {
    const g = play(['Take the silver', 'Let him go'])
    await toCellar(g); await g.visit('vey')
    expect(g.seen.ending).toBe('A profitable dark')
  })
  test('can change its mind after taking the silver', async () => {
    const g = play(['Take the silver', 'Go to the watch', 'Hand over', 'Put the silver'])
    await toCellar(g); await g.visit('vey')
    expect(g.seen.items).toContain('Silver')
    await g.visit('brandt')
    expect(g.seen.ending).toBe('The lamps stay lit')
    expect(g.shown.some((t) => t.startsWith('-Silver'))).toBe(true)
  })
  test('finding the page before asking Pip does not strand the player', async () => {
    const g = play(['Hand over'])
    await g.s.start(); await g.settle()
    for (const l of LAMPS) await g.visit(l)
    for (const id of ['brandt', 'ledger_page', 'vey', 'tobias', 'pip', 'vey', 'cellar_door', 'brandt']) await g.visit(id)
    expect(g.seen.ending).toBe('The lamps stay lit')
  })
})

describe('rules', () => {
  test('the gate holds until every lamp is lit', async () => {
    const g = play()
    await g.s.start(); await g.settle()
    const page = g.s.world.get('ledger_page')
    expect(g.s.player.goTo(page.x, page.y)).toBe(false)
    for (const l of LAMPS.slice(1)) await g.visit(l)
    await g.visit('brandt')
    expect(g.s.world.get('iron_gate').state).toBe('closed')
    expect(g.log.at(-1)).toContain("That's 4 so far")
  })
  test('every person, prop and marker stands somewhere the player can use it', async () => {
    const g = play(['Hand over'])
    await toCellar(g)
    for (const e of g.s.world.entities.values()) {
      if (e.visible && !e.def.sprite === false && e.def.id !== 'player') expect(g.s.world.wall(e.x, e.y), e.id).toBe(false)
      if (e.visible && g.s.script.handles(e.def.id, 'on_interact')) { expect(g.s.player.goTo(e.x, e.y), e.id).toBe(true); g.s.player.halt() }
    }
  })
  test('a restored save carries on where it was, without repeating toasts', async () => {
    const a = play()
    await a.s.start(); await a.settle(); await a.visit('lamp_inn'); await a.visit('tobias')
    const b = play()
    b.s.restore(JSON.parse(JSON.stringify(a.save())))
    expect(b.seen.items).toEqual(['Bread'])
    expect(b.toasts).toEqual([]); expect(b.shown).toEqual([])
    expect(b.s.world.get('lamp_inn').state).toBe('lit')
    expect(b.s.player.self.x).toBe(a.s.player.self.x)
    await b.visit('pip')
    expect(b.seen.objective).toContain('proof')
  })
  test('footsteps follow the ground', async () => {
    const g = play()
    await g.s.start(); await g.settle()
    const heard = async (x: number, y: number, dir: 'up' | 'left') => {
      const me = g.s.player.self
      Object.assign(me, { x, y, px: x, py: y }); g.sounds.length = 0
      g.s.player.go(dir); g.s.update(0.05); g.s.player.halt(); await g.settle()
      return g.sounds
    }
    expect(await heard(7, 28, 'left')).toEqual(['player/step'])
    expect(await heard(20, 25, 'up')).toEqual(['player/step_wood'])
    expect(await heard(24, 7, 'left')).toEqual(['player/step_grass'])
  })
  test('scripts and items are heard, and a restored save is not', async () => {
    const g = play()
    await toCellar(g)
    for (const key of ['street_lamp/light', 'chapel_yard/bell', 'iron_gate/open', 'cellar_door/unlock', 'take', 'drop']) expect(g.sounds).toContain(key)
    const b = play()
    b.s.restore(JSON.parse(JSON.stringify(g.save())))
    expect(b.sounds).toEqual([])
  })
  test('barks do not interrupt a run', async () => {
    const g = play()
    await g.s.start(); await g.settle()
    const me = g.s.player.self
    Object.assign(me, { x: 13, y: 28, px: 13, py: 28 })
    g.s.player.go('right')
    for (let i = 0; i < 40 && me.x < 23; i++) { g.s.update(0.05); g.s.update(0.05); g.s.update(0.05); await new Promise((r) => setImmediate(r)) }
    expect(g.log.some((l) => l.startsWith('(pip)'))).toBe(true)
    expect(me.x).toBe(23)
  })
})

test('every lit window on the map gives light', () => {
  const { s } = play(), map = read('map.tmj'), LIT = 70 + map.tilesets[0].firstgid
  const lit: string[] = map.layers.flatMap((l: { data?: number[] }) => (l.data ?? []).flatMap((gid, i) => (gid === LIT ? [`window_glow@${i % map.width},${Math.floor(i / map.width)}`] : [])))
  expect(lit.length).toBeGreaterThan(0)
  for (const id of lit) expect(s.world.get(id).def.light).toBeDefined()
})

test('the player walks at the speed the game asks for', async () => {
  const g = play()
  await g.s.start(); await g.settle()
  expect(g.s.player.self.speed).toBe(content.game.walkSpeed)
})

test('items that change hands show in the dialog, with the words that go with them', async () => {
  const g = play([], 'bright-wood')
  await g.s.start(); await g.settle()
  for (const id of ['maud', 'hob', 'stump', 'hives', 'hob']) await g.visit(id)
  expect(g.shown.map((t) => t.split(' | ')[0])).toEqual(['+Moss', '-Moss', '+Honey', '-Honey', '+Billhook'])
  expect(g.shown[0]).toContain('It comes away cool')
  expect(g.shown[3]).toContain('You hand over the comb')
  expect(g.shown[4]).toContain("That's summer")
  const ward = play()
  await toCellar(ward)
  for (const [item, words] of [['+Bread', 'a promise is a promise'], ['-Bread', 'You hold out the loaf'], ['+LedgerPage', 'A page torn'], ['+CellarKey', 'Take the key'], ['-CellarKey', 'The lock turns']]) {
    expect(ward.shown.find((t) => t.startsWith(item!))).toContain(words)
  }
  // With no words to go with it, an item gets a box of its own.
  g.s.inventoryChanged(['Billhook', 'Bread']); await g.s.settle()
  expect(g.shown.at(-1)).toBe('+Bread | ')
})

describe('the wood', () => {
  const ERRANDS = ['maud', 'hob', 'stump', 'hives', 'hob', 'brambles']
  /** Go on from wherever the first scene has sent us. */
  async function onward(from: ReturnType<typeof play>, prefer: string[]) {
    const { onward } = from.s
    expect(onward?.scene).toBe('bright-wood')
    const g = play(prefer, onward!.scene)
    g.s.restore(JSON.parse(JSON.stringify(onward))); await g.settle()
    return g
  }
  test('follows an honest end, and can be finished', async () => {
    const ward = play(['Hand over'])
    await toCellar(ward); await ward.visit('brandt')
    const g = await onward(ward, ['Take tonight'])
    expect(g.s.world.get('crake').visible).toBe(true)
    expect(g.s.world.get('vey_abroad').visible).toBe(false)
    for (const id of [...ERRANDS, 'sluice']) await g.visit(id) // Crake speaks up first
    expect(g.s.world.get('sluice').state).toBe('shut')
    await g.visit('sluice')
    expect(g.s.world.get('millwheel').state).toBe('turning')
    expect(g.s.world.get('poppies_1').state).toBe('tall')
    await g.visit('maud')
    expect(g.seen.items).toContain('LampOil')
    expect(g.seen.ending).toBe('The long light')
    expect(g.s.onward).toBe(null)
  })
  test('follows a dishonest end, with Vey and his silver', async () => {
    const ward = play(['Take the silver', 'Let him go'])
    await toCellar(ward); await ward.visit('vey')
    const good = await onward(ward, ['opening the dam', "Vey's silver"])
    expect(good.seen.items).toEqual(['Silver'])
    expect(good.s.world.get('crake').visible).toBe(false)
    for (const id of [...ERRANDS, 'vey_abroad', 'sluice', 'maud']) await good.visit(id)
    expect(good.seen.ending).toBe('A debt paid in oil')
    const bad = await onward(ward, ['Take the oil'])
    for (const id of [...ERRANDS, 'vey_abroad']) await bad.visit(id)
    expect(bad.seen.ending).toBe('Paid twice')
  })
  test('needs the smoke, the honey and the hook, in whatever order they are found', async () => {
    const g = play(['I need to borrow', 'How hard'], 'bright-wood')
    await g.s.start(); await g.settle()
    await g.visit('hives'); expect(g.seen.items).toEqual([])
    await g.visit('brambles'); expect(g.s.world.get('brambles').state).toBe('grown')
    const field = g.s.world.get('poppies_1')
    expect(g.s.player.goTo(field.x, field.y)).toBe(false)
    for (const id of ['stump', 'hives', 'hob']) await g.visit(id)
    expect(g.seen.items).toEqual(['Billhook'])
    await g.visit('brambles')
    expect(g.s.player.goTo(field.x, field.y)).toBe(true)
  })
  test('everyone and everything in it can be reached', async () => {
    const g = play([], 'bright-wood')
    await g.s.start(); await g.settle(); g.s.setState('brambles', 'cut')
    for (const e of g.s.world.entities.values()) {
      if (e.visible && g.s.script.handles(e.def.id, 'on_interact')) { expect(g.s.player.goTo(e.x, e.y), e.id).toBe(true); g.s.player.halt() }
    }
  })
  test('a save made there goes back there', async () => {
    const a = play([], 'bright-wood')
    await a.s.start(); await a.settle(); await a.visit('stump')
    const save = JSON.parse(JSON.stringify(a.save()))
    expect(save.scene).toBe('bright-wood')
    const b = play([], save.scene)
    b.s.restore(save)
    expect(b.seen.items).toEqual(['Moss'])
    expect(b.s.world.get('player').state).toBe('day')
  })
})
