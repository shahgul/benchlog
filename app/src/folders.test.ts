import { describe, expect, it } from 'vitest'
import { hangings } from './folders'
import { normalizeItem } from './item'

const items = (n: number, art: string) => Array.from({ length: n }, (_, k) => normalizeItem({ id: `${art}${k}`, name: `${art} ${k}`, tag: k, art }))

describe('hangings', () => {
  it('keeps one or two of a kind on their own pegs', () => {
    expect(hangings(items(2, 'lens')).map((h) => h.folder)).toEqual([false, false])
  })

  it('puts three or more in a folder, up to four to a folder, shared evenly', () => {
    expect(hangings(items(3, 'lens'))).toMatchObject([{ folder: true, parts: 1 }])
    expect(hangings(items(5, 'lens')).map((h) => h.items.length)).toEqual([3, 2])
    expect(hangings(items(8, 'lens')).map((h) => h.items.length)).toEqual([4, 4])
  })

  it('never folders the plain boxes', () => {
    expect(hangings(items(4, 'box')).every((h) => !h.folder)).toBe(true)
  })
})
