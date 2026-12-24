import { expect, test } from 'vitest'
import { loadContent } from '../tools/content'

test('the shipped content is valid', () => {
  const c = loadContent('content')
  expect(c.entities.pip!.name).toBe('Pip')
  expect(JSON.parse(c.story).inkVersion).toBeGreaterThan(19)
})
