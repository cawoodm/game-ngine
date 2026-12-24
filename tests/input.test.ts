import { expect, test } from 'vitest'
import { Gesture } from '../src/engine/input'
import { parseLine } from '../src/engine/script'

const rig = () => { const log: string[] = []; return { log, g: new Gesture({ go: (d) => log.push(d), halt: () => log.push('halt'), tap: (x, y) => log.push(`tap ${x},${y}`) }) } }

test('a flick keeps running', () => { const { log, g } = rig(); g.down(1, 0, 0, 0); g.move(1, 40, 5); g.up(1, 60, 6, 120); expect(log).toEqual(['right']) })
test('a held drag steers and stops on release', () => { const { log, g } = rig(); g.down(1, 0, 0, 0); g.move(1, 0, 90); g.move(1, -45, 90); g.up(1, -45, 90, 900); expect(log).toEqual(['down', 'left', 'halt']) })
test('a still finger is a tap, however slow', () => { const { log, g } = rig(); g.down(1, 10, 10, 0); g.up(1, 13, 12, 900); expect(log).toEqual(['tap 13,12']) })
test('a second finger is ignored', () => { const { log, g } = rig(); g.down(1, 0, 0, 0); g.down(2, 50, 50, 5); g.move(2, 50, 200); g.up(2, 50, 200, 50); g.up(1, 0, 0, 100); expect(log).toEqual(['tap 0,0']) })
test('a cancelled steer stops', () => { const { log, g } = rig(); g.down(1, 0, 0, 0); g.move(1, 0, -50); g.cancel(1); expect(log).toEqual(['up', 'halt']) })
test('speech and narration are told apart', () => {
  expect(parseLine('Sister Agnes: Wet out.')).toEqual({ speaker: 'Sister Agnes', text: 'Wet out.' })
  expect(parseLine('He said: nothing.')).toEqual({ speaker: 'He said', text: 'nothing.' })
  expect(parseLine('"Lamp oil: 6"')).toEqual({ text: '"Lamp oil: 6"' })
})
