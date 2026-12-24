// Pure merge and diff rules for sync. Nothing here touches the network, IndexedDB or React.
import { normalizeItem } from '../item'
import type { Attachment, Data, Item } from '../types'
import { ADDED_FIELDS, type ItemFields, type Op, type WireAttachment, type WireItem } from './protocol'

export interface BaseRecord {
  rev: number
  tag: number
  /** The fields as last seen on the server. */
  fields: ItemFields
}

export interface SyncState {
  /** The first upload has been agreed to (or there was nothing to upload). */
  signedInOnce: boolean
  signedOut: boolean
  /** The person turned sync off here, so it must not turn itself back on. */
  stopped?: boolean
  serverId: string
  seq: number
  lastSynced: number
  base: Record<string, BaseRecord>
  /** Items the person removed, with the rev they had. 0 means the create was still in flight. */
  deletions: Record<string, number>
}

export const freshState = (): SyncState => ({ signedInOnce: false, signedOut: true, serverId: '', seq: 0, lastSynced: 0, base: {}, deletions: {} })

export const isOn = (s: SyncState) => s.signedInOnce && !s.signedOut

/** Hash and size of each attachment, by data URL. */
export type Hashes = ReadonlyMap<string, { hash: string; size: number }>

const wireAttachment = ({ id, name, type, hash, size }: WireAttachment): WireAttachment => ({ id, name, type, hash, size })

const isDay = (d: string) => {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d
}

export function toFields(i: Item, hashes: Hashes): ItemFields {
  return {
    name: i.name,
    spec: i.spec,
    art: i.art,
    use: i.use,
    category: i.category,
    brand: i.brand,
    model: i.model,
    serial: i.serial,
    // Imports can hold numbers and dates the server refuses, which would block the whole batch.
    quantity: Math.min(1_000_000, Math.max(1, Math.round(i.quantity))),
    purchaseDate: isDay(i.purchaseDate) ? i.purchaseDate : '',
    price: i.price !== null && i.price >= 0 ? i.price : null,
    store: i.store,
    warrantyMonths: Math.min(1200, Math.max(0, Math.round(i.warrantyMonths))),
    location: i.location,
    status: i.status,
    noWarranty: i.noWarranty,
    person: i.person,
    statusDate: isDay(i.statusDate) ? i.statusDate : '',
    salePrice: i.salePrice !== null && i.salePrice >= 0 ? i.salePrice : null,
    notes: i.notes,
    // A file that has not been hashed yet is new, so it must compare as different.
    attachments: i.attachments.map((a) => wireAttachment({ ...a, ...(hashes.get(a.data) ?? { hash: '', size: -1 }) })),
    createdAt: i.createdAt,
    pos: Math.max(0, Math.round(i.pos)),
  }
}

type Key = keyof ItemFields

/** A base saved before a field existed means its default, not a change to push. */
const seen = (fields: ItemFields) => ({ ...ADDED_FIELDS, ...fields })

function changedKeys(from: ItemFields, to: ItemFields): Key[] {
  return (Object.keys(to) as Key[]).filter((k) => JSON.stringify(from[k]) !== JSON.stringify(to[k]))
}

export function planOps(data: Data, state: SyncState, hashes: Hashes): Op[] {
  const ops: Op[] = []
  for (const item of data.items) {
    const fields = toFields(item, hashes)
    const base = state.base[item.id]
    if (!base) {
      ops.push({ op: 'put', id: item.id, tag: item.tag, fields })
      continue
    }
    const changed = changedKeys(seen(base.fields), fields)
    if (changed.length) ops.push({ op: 'put', id: item.id, fields: Object.fromEntries(changed.map((k) => [k, fields[k]])) })
  }
  // Only explicit removals become deletes. An item that is merely missing does not.
  const here = new Set(data.items.map((i) => i.id))
  for (const [id, baseRev] of Object.entries(state.deletions)) {
    if (baseRev > 0 && !here.has(id)) ops.push({ op: 'delete', id, baseRev })
  }
  return ops
}

/** Call when the person removes an item. `inflight` holds the ids of creates being sent. */
export function recordRemoval(state: SyncState, id: string, inflight: ReadonlySet<string>): SyncState {
  const base = state.base[id]
  if (!base && !inflight.has(id)) return state
  return { ...state, deletions: { ...state.deletions, [id]: base?.rev ?? 0 } }
}

/** A different serverId means a new database: forget what the old one held, keep local items. */
export function resetForServer(state: SyncState, serverId: string): SyncState {
  if (state.serverId === serverId) return state
  if (!state.serverId) return { ...state, serverId }
  return { ...state, serverId, seq: 0, base: {}, deletions: {} }
}

export interface ApplyContext {
  hashes: Hashes
  /** The data URL for a file the server refers to. */
  dataFor: (a: WireAttachment) => string
  /** When applying a push response: the full fields of each put as they were sent. */
  sent?: ReadonlyMap<string, ItemFields>
}

export function applyServer(data: Data, state: SyncState, records: WireItem[], { hashes, dataFor, sent }: ApplyContext): { data: Data; state: SyncState } {
  const items = new Map(data.items.map((i) => [i.id, i]))
  const base = { ...state.base }
  const deletions = { ...state.deletions }
  const added: Item[] = []
  let dirty = false
  let nextTag = data.nextTag

  for (const record of records) {
    const { id, tag, rev } = record
    nextTag = Math.max(nextTag, tag + 1)
    if (base[id] && rev < base[id].rev) continue
    const local = items.get(id)
    if (local) delete deletions[id]
    // What the server is known to have had from us. Local differences from it are not pushed yet.
    const known = sent?.get(id) ?? (base[id] && seen(base[id].fields))

    if (record.deleted) {
      delete deletions[id]
      delete base[id] // with unpushed edits the item stays, and the next push revives it
      if (local && known && !changedKeys(known, toFields(local, hashes)).length) {
        items.delete(id)
        dirty = true
      }
      continue
    }

    const removedAt = deletions[id]
    if (removedAt !== undefined && rev <= removedAt) continue

    const attachments: Attachment[] = record.fields.attachments.map((a) => ({ id: a.id, name: a.name, type: a.type, data: dataFor(a) }))
    const remote = normalizeItem({ ...record.fields, id, tag, attachments })
    const fields = { ...toFields(remote, hashes), attachments: record.fields.attachments.map(wireAttachment) }
    base[id] = { rev, tag, fields }

    if (removedAt !== undefined) {
      const ours = sent?.get(id)
      if (ours && !changedKeys(ours, fields).length) {
        deletions[id] = rev // the only change since the removal was our own
        continue
      }
      delete deletions[id] // an edit beats a delete
    }

    if (!local) {
      added.push(remote)
      dirty = true
      continue
    }
    const mine = toFields(local, hashes)
    const keep = known ? changedKeys(known, mine) : (Object.keys(mine) as Key[])
    const merged: Item = { ...remote, ...Object.fromEntries(keep.map((k) => [k, local[k]])) }
    if (merged.tag !== local.tag || changedKeys(mine, toFields(merged, hashes)).length) {
      items.set(id, merged)
      dirty = true
    }
  }

  const nextState = { ...state, base, deletions }
  if (!dirty && nextTag === data.nextTag) return { data, state: nextState }
  added.sort((a, b) => b.createdAt - a.createdAt)
  const list = [...added, ...items.values()]
  return { data: { items: list, nextTag: list.reduce((n, i) => Math.max(n, i.tag + 1), nextTag) }, state: nextState }
}
