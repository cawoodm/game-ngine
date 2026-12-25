import { expect, test } from 'vitest'
import { through } from '../src/engine/effects'

test('taps follow the bulge of the tube, and nothing else moves them', () => {
  expect(through('crt', 0.5, 0.5)).toEqual([0.5, 0.5])
  const [x, y] = through('crt', 0.02, 0.98)
  expect(x).toBeLessThan(0.02); expect(y).toBeGreaterThan(0.98)
  expect(Math.abs(x - 0.02)).toBeLessThan(0.02)
  for (const look of ['none', 'film', 'handheld'] as const) expect(through(look, 0.02, 0.98)).toEqual([0.02, 0.98])
})
