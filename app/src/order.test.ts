import { describe, expect, it } from 'vitest'
import { byPlace, rearrange } from './order'
import type { Item } from './types'

const item = (tag: number, pos = 0) => ({ id: `i${tag}`, tag, pos }) as Item
const after = (all: Item[], changed: Item[]) =>
  all.map((i) => changed.find((c) => c.id === i.id) ?? i).sort(byPlace).map((i) => i.tag)

describe('rearrange', () => {
  const [a, b, c] = [item(1), item(2), item(3)]

  it('moves a drawing later or earlier', () => {
    expect(after([a, b, c], rearrange([[a], [b], [c]], 0, 2))).toEqual([2, 3, 1])
    expect(after([a, b, c], rearrange([[a], [b], [c]], 2, 0))).toEqual([3, 1, 2])
  })

  it('moves a folder as one piece', () => {
    expect(after([a, b, c], rearrange([[a, b], [c]], 0, 1))).toEqual([3, 1, 2])
  })

  it('saves only what moved, and clears the place of what is back home', () => {
    expect(rearrange([[a], [b], [c]], 1, 2).map((i) => i.tag)).toEqual([3, 2])
    const moved = [item(2, 1), item(1, 2)]
    expect(rearrange([[moved[0]], [moved[1]]], 0, 1).map((i) => i.pos)).toEqual([0, 0])
  })

  it('leaves new items at the end', () => {
    const changed = rearrange([[a], [b]], 0, 1)
    expect(after([a, b, item(3)], changed)).toEqual([2, 1, 3])
  })

  it('does nothing without a move', () => {
    expect(rearrange([[a], [b]], 1, 1)).toEqual([])
    expect(rearrange([[a], [b]], 0, 5)).toEqual([])
  })

  it('still moves when two items share a place', () => {
    const [x, y] = [item(1, 5), item(2, 5)]
    expect(after([x, y], rearrange([[x], [y]], 0, 1))).toEqual([2, 1])
  })
})
