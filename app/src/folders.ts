import { kindKey } from './art/drawing'
import type { ArtKey } from './art/stickers'
import type { Item } from './types'

/** Two of a kind share a folder. A folder holds four papers, the most that stay readable when open. */
export const FOLDER_FROM = 2
export const FOLDER_MAX = 4

/** Big things differ too much to hide two of them away: they need three. */
const BIG: ArtKey[] = ['laptop', 'tablet', 'monitor', 'tv']

/** Kinds that share one folder: a cable is a cable, whatever its ends. */
const family = (kind: ArtKey): ArtKey => (kind === 'dpcable' ? 'usbcable' : kind)

const PLURAL: Partial<Record<ArtKey, string>> = { usbcable: 'Cables', lens: 'Lenses', headphones: 'Headphones', earbuds: 'Earbuds', ram: 'Memory', psu: 'Power supplies', battery: 'Batteries', watch: 'Watches' }

export const plural = (kind: ArtKey, label: string) => PLURAL[kind] ?? `${label}s`

export type Hanging = { kind: ArtKey; items: Item[]; folder: boolean; part: number; parts: number }

/** What hangs on a board, in order: single items, and folders where a kind has piled up. */
export function hangings(items: Item[]): Hanging[] {
  const byKind = new Map<ArtKey, Item[]>()
  for (const i of items) {
    const kind = family(kindKey(i))
    byKind.set(kind, [...(byKind.get(kind) ?? []), i])
  }
  return [...byKind].flatMap(([kind, all]): Hanging[] => {
    // unlike things share the plain box, so a folder of them would say nothing
    if (all.length < (BIG.includes(kind) ? 3 : FOLDER_FROM) || kind === 'box') return all.map((i) => ({ kind: kindKey(i), items: [i], folder: false, part: 1, parts: 1 }))
    const parts = Math.ceil(all.length / FOLDER_MAX)
    // shared out evenly, so the last folder is never left with a single paper
    const from = (n: number) => Math.ceil((n * all.length) / parts)
    return Array.from({ length: parts }, (_, n) => ({ kind, items: all.slice(from(n), from(n + 1)), folder: true, part: n + 1, parts }))
  })
}
