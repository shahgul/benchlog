import type { Item } from './types'

/** Where an item hangs on its board: where it was put, or else the order it was added. */
export const placeOf = (i: Item) => i.pos || i.tag

export const byPlace = (a: Item, b: Item) => placeOf(a) - placeOf(b) || a.tag - b.tag

/**
 * Moves one peg of a board (a drawing, or a folder of items) to where another is.
 * The places already in use are handed out again in the new order, so only what
 * moved changes and anything added later still hangs at the end.
 * Returns the items to save.
 */
export function rearrange(pegs: Item[][], from: number, to: number): Item[] {
  if (from === to || !pegs[from] || !pegs[to]) return []
  const next = [...pegs]
  next.splice(to, 0, ...next.splice(from, 1))
  const places = pegs.flat().map(placeOf).sort((a, b) => a - b)
  // two browsers can have handed out the same place: keep them strictly rising
  for (let n = 1; n < places.length; n++) places[n] = Math.max(places[n], places[n - 1] + 1)
  return next.flat().flatMap((item, n) => (places[n] === placeOf(item) ? [] : [{ ...item, pos: places[n] === item.tag ? 0 : places[n] }]))
}
