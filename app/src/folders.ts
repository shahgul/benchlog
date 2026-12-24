import { kindKey } from './art/drawing'
import type { ArtKey } from './art/stickers'
import type { Item } from './types'

/** Two of a kind share a folder. Up to four fan out as papers; a fuller folder unfolds onto its board. */
export const FOLDER_FROM = 2
export const FOLDER_FAN = 4
export const fansOut = (count: number) => count <= FOLDER_FAN

/** Big things differ too much to hide two of them away: they need three. */
const BIG: ArtKey[] = ['laptop', 'tablet', 'monitor', 'tv']

/** Kinds that share one folder: a cable is a cable, whatever its ends. */
const family = (kind: ArtKey): ArtKey => (kind === 'dpcable' ? 'usbcable' : kind)

const PLURAL: Partial<Record<ArtKey, string>> = { usbcable: 'Cables', lens: 'Lenses', headphones: 'Headphones', earbuds: 'Earbuds', ram: 'Memory', psu: 'Power supplies', battery: 'Batteries', watch: 'Watches' }

export const plural = (kind: ArtKey, label: string) => PLURAL[kind] ?? `${label}s`

export type Hanging = { kind: ArtKey; items: Item[]; folder: boolean }

/** What hangs on a board, in order: single items, and folders where a kind has piled up. */
export function hangings(items: Item[]): Hanging[] {
  const byKind = new Map<ArtKey, Item[]>()
  for (const i of items) {
    const kind = family(kindKey(i))
    byKind.set(kind, [...(byKind.get(kind) ?? []), i])
  }
  return [...byKind].flatMap(([kind, all]): Hanging[] => {
    // unlike things share the plain box, so a folder of them would say nothing
    if (all.length < (BIG.includes(kind) ? 3 : FOLDER_FROM) || kind === 'box') return all.map((i) => ({ kind: kindKey(i), items: [i], folder: false }))
    return [{ kind, items: all, folder: true }]
  })
}
