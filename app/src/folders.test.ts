import { describe, expect, it } from 'vitest'
import { hangings } from './folders'
import { normalizeItem } from './item'

const items = (n: number, art: string) => Array.from({ length: n }, (_, k) => normalizeItem({ id: `${art}${k}`, name: `${art} ${k}`, tag: k, art }))

describe('hangings', () => {
  it('keeps a single thing, and two big ones, on their own pegs', () => {
    expect(hangings(items(1, 'lens')).map((h) => h.folder)).toEqual([false])
    expect(hangings(items(2, 'laptop')).map((h) => h.folder)).toEqual([false, false])
  })

  it('folders two small things, and counts every cable as one kind', () => {
    expect(hangings(items(2, 'lens'))).toMatchObject([{ folder: true }])
    expect(hangings([...items(1, 'usbcable'), ...items(1, 'dpcable')])).toMatchObject([{ folder: true, kind: 'usbcable' }])
  })

  it('puts them in folders of, up to four to a folder, shared evenly', () => {
    expect(hangings(items(3, 'lens'))).toMatchObject([{ folder: true, parts: 1 }])
    expect(hangings(items(5, 'lens')).map((h) => h.items.length)).toEqual([3, 2])
    expect(hangings(items(8, 'lens')).map((h) => h.items.length)).toEqual([4, 4])
  })

  it('never folders the plain boxes', () => {
    expect(hangings(items(4, 'box')).every((h) => !h.folder)).toBe(true)
  })
})
