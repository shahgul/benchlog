import { describe, expect, it } from 'vitest'
import { normalizeItem } from '../item'
import type { Data, Item } from '../types'
import type { ItemFields, WireItem } from './protocol'
import { applyServer, freshState, planOps, recordRemoval, resetForServer, toFields, type Hashes, type SyncState } from './merge'

const hashes: Hashes = new Map()
const noFiles = () => {
  throw new Error('no files in these tests')
}
const item = (id: string, tag: number, over: Partial<Item> = {}): Item => ({ ...normalizeItem({ id, tag, name: id }), ...over })
const fields = (i: Item): ItemFields => toFields(i, hashes)
const wire = (i: Item, rev: number, deleted = false): WireItem => ({ id: i.id, tag: i.tag, rev, deleted, fields: fields(i) })
const data = (...items: Item[]): Data => ({ items, nextTag: Math.max(0, ...items.map((i) => i.tag)) + 1 })
/** State in which every given item is already on the server at rev 1. */
const synced = (...items: Item[]): SyncState => ({
  ...freshState(),
  serverId: 's1',
  seq: 1,
  base: Object.fromEntries(items.map((i) => [i.id, { rev: 1, tag: i.tag, fields: fields(i) }])),
})
const apply = (d: Data, s: SyncState, items: WireItem[], sent?: Map<string, ItemFields>) => applyServer(d, s, items, { hashes, dataFor: noFiles, sent })

const a = item('a', 1, { name: 'Laptop', location: 'Desk' })

describe('planOps', () => {
  it('creates an item that is not in base, with every field', () => {
    expect(planOps(data(a), freshState(), hashes)).toEqual([{ op: 'put', id: 'a', tag: 1, fields: fields(a) }])
  })
  it('patches only the changed fields', () => {
    expect(planOps(data({ ...a, location: 'Shelf' }), synced(a), hashes)).toEqual([{ op: 'put', id: 'a', fields: { location: 'Shelf' } }])
  })
  it('has nothing to do when nothing changed', () => {
    expect(planOps(data(a), synced(a), hashes)).toEqual([])
  })
  it('never deletes because the local list is empty', () => {
    expect(planOps(data(), synced(a), hashes)).toEqual([])
  })
  it('deletes what the person removed', () => {
    const state = recordRemoval(synced(a), 'a', new Set())
    expect(planOps(data(), state, hashes)).toEqual([{ op: 'delete', id: 'a', baseRev: 1 }])
  })
  it('records no deletion for an item the server has never seen', () => {
    const state = freshState()
    expect(recordRemoval(state, 'a', new Set())).toBe(state)
  })
})

describe('applyServer', () => {
  it('keeps the local field and takes the other remote one', () => {
    const local = { ...a, location: 'Shelf' }
    const out = apply(data(local), synced(a), [wire({ ...a, name: 'Old laptop' }, 2)])
    expect(out.data.items[0]).toMatchObject({ name: 'Old laptop', location: 'Shelf' })
    expect(planOps(out.data, out.state, hashes)).toEqual([{ op: 'put', id: 'a', fields: { location: 'Shelf' } }])
  })
  it('keeps a locally edited item that the server deleted, and pushes all of it again', () => {
    const local = { ...a, location: 'Shelf' }
    const out = apply(data(local), synced(a), [wire(a, 2, true)])
    expect(out.data.items).toEqual([local])
    expect(planOps(out.data, out.state, hashes)).toEqual([{ op: 'put', id: 'a', tag: 1, fields: fields(local) }])
  })
  it('brings back a locally removed item that the server edited', () => {
    const state = recordRemoval(synced(a), 'a', new Set())
    const out = apply(data(), state, [wire({ ...a, name: 'Edited' }, 2)])
    expect(out.data.items[0].name).toBe('Edited')
    expect(out.state.deletions).toEqual({})
  })
  it('removes an unchanged item that the server deleted', () => {
    const out = apply(data(a), synced(a), [wire(a, 2, true)])
    expect(out.data.items).toEqual([])
    expect(out.state.base).toEqual({})
    expect(out.data.nextTag).toBe(2)
  })
  it('forgets a deletion the server confirms', () => {
    const out = apply(data(), recordRemoval(synced(a), 'a', new Set()), [wire(a, 2, true)])
    expect(out.state.deletions).toEqual({})
    expect(out.data.items).toEqual([])
  })
  it('keeps a deletion waiting when the server record has not moved', () => {
    const out = apply(data(), recordRemoval(synced(a), 'a', new Set()), [wire(a, 1)])
    expect(out.data.items).toEqual([])
    expect(out.state.deletions).toEqual({ a: 1 })
  })
  it('takes the server tag and keeps nextTag above every tag', () => {
    const out = apply(data(a), freshState(), [wire({ ...a, tag: 9 }, 2)], new Map([['a', fields(a)]]))
    expect(out.data.items[0].tag).toBe(9)
    expect(out.data.nextTag).toBe(10)
  })
  it('keeps an edit made while a new item was being sent', () => {
    const out = apply(data({ ...a, location: 'Bag' }), freshState(), [wire(a, 2)], new Map([['a', fields(a)]]))
    expect(out.data.items[0].location).toBe('Bag')
  })
  it('keeps a change made back to the old value while the first change was being sent', () => {
    const sent = { ...fields(a), location: 'Shelf' }
    const out = apply(data(a), synced(a), [wire({ ...a, location: 'Shelf' }, 2)], new Map([['a', sent]]))
    expect(out.data.items[0].location).toBe('Desk')
    expect(planOps(out.data, out.state, hashes)).toEqual([{ op: 'put', id: 'a', fields: { location: 'Desk' } }])
  })
  it('still deletes an item removed while it was being sent', () => {
    const state = recordRemoval(freshState(), 'a', new Set(['a']))
    const out = apply(data(), state, [wire(a, 2)], new Map([['a', fields(a)]]))
    expect(out.data.items).toEqual([])
    expect(planOps(out.data, out.state, hashes)).toEqual([{ op: 'delete', id: 'a', baseRev: 2 }])
  })
  it('passes server items through normalizeItem', () => {
    const bad = wire(a, 2)
    bad.fields = { ...bad.fields, quantity: 0, art: 'nope' as ItemFields['art'] }
    const out = apply(data(), freshState(), [bad])
    expect(out.data.items[0]).toMatchObject({ quantity: 1, art: 'box' })
    expect(planOps(out.data, out.state, hashes)).toEqual([])
  })
  it('returns the same data object when nothing changes', () => {
    const d = data(a)
    expect(apply(d, synced(a), [wire(a, 1)]).data).toBe(d)
  })
})

describe('resetForServer', () => {
  it('starts again from 0 on a new server and keeps the same state otherwise', () => {
    const state = recordRemoval(synced(a), 'a', new Set())
    expect(resetForServer(state, 's1')).toBe(state)
    expect(resetForServer(state, 's2')).toMatchObject({ serverId: 's2', seq: 0, base: {}, deletions: {} })
  })
})

describe('a base saved before item status', () => {
  const old = () => {
    const state = synced(a)
    const { status: _s, person: _p, statusDate: _d, salePrice: _v, ...fieldsBefore } = state.base.a.fields
    return { ...state, base: { a: { ...state.base.a, fields: fieldsBefore as ItemFields } } }
  }
  it('pushes nothing for an untouched item, so defaults cannot overwrite another browser', () => {
    expect(planOps(data(a), old(), hashes)).toEqual([])
  })
  it('takes a status set in another browser', () => {
    const out = apply(data(a), old(), [wire({ ...a, status: 'lent', person: 'Sam' }, 2)])
    expect(out.data.items[0]).toMatchObject({ status: 'lent', person: 'Sam' })
  })
})
