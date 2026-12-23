import { expect, it } from 'vitest'
import { isArtKey } from '../art/stickers'
import { CATEGORIES, USES } from '../types'
import { ART_KEYS, CATEGORY_NAMES, USE_NAMES } from './protocol'
import { KINDS } from '../kinds'

it('lists the same drawings, categories and uses as the app', () => {
  expect(ART_KEYS.every(isArtKey)).toBe(true)
  expect([...ART_KEYS].sort()).toEqual(Object.keys(KINDS).sort())
  expect([...CATEGORY_NAMES]).toEqual([...CATEGORIES])
  expect([...USE_NAMES]).toEqual(USES.map(([u]) => u))
})
