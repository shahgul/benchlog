import type { Item } from './types'

/** Sold, given, lost and binned things have left. A lent one is still yours. */
export const isGone = (i: Item) => i.status !== 'owned' && i.status !== 'lent'

const key = (name: string) => name.trim().toLowerCase()

export const samePerson = (a: string, b: string) => key(a) === key(b)

/** One line saying who has it, or where it went. Empty when you have it yourself. */
export function holding(i: Item): string {
  const who = i.person.trim()
  const to = who ? ` to ${who}` : ''
  switch (i.status) {
    case 'owned':
      return who && `With ${who}`
    case 'lent':
      return who ? `Lent to ${who}` : 'Lent out'
    case 'given':
      return who ? `Given to ${who}` : 'Given away'
    case 'sold':
      return `Sold${to}`
    case 'lost':
      return 'Lost'
    case 'binned':
      return 'Binned'
  }
}

/** Everyone holding something of yours, each once, in name order. */
export function people(items: Item[]): string[] {
  const names = new Map<string, string>()
  for (const i of items) if (!isGone(i) && i.person.trim() && !names.has(key(i.person))) names.set(key(i.person), i.person.trim())
  return [...names.values()].sort((a, b) => a.localeCompare(b))
}
