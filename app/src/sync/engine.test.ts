import { describe, expect, it } from 'vitest'
import { normalizeItem } from '../item'
import type { Data, Item } from '../types'
import { createApi } from './api'
import { serial, syncRound, type Host } from './engine'
import { freshState, recordRemoval, type SyncState } from './merge'
import { MAX_OPS, type ItemFields, type Op, type PushRequest, type WireItem } from './protocol'

/** An in-memory server that follows protocol.ts. */
function fakeServer() {
  const s = {
    id: 's1',
    seq: 0,
    nextTag: 1,
    items: new Map<string, WireItem>(),
    blobs: new Map<string, Uint8Array<ArrayBuffer>>(),
    log: [] as string[],
    pushes: [] as Op[][],
    loseNextPush: false,
    signedIn: true,
    /** Runs while a push is in flight. */
    during: null as null | (() => void),
    reset() {
      s.id = 's2'
      s.seq = 0
      s.nextTag = 1
      s.items.clear()
      s.blobs.clear()
    },
    apply(op: Op) {
      const old = s.items.get(op.id)
      if (op.op === 'delete') {
        if (old && !old.deleted && old.rev <= op.baseRev) s.items.set(op.id, { ...old, deleted: true, rev: ++s.seq })
        return
      }
      if (!old && !('name' in op.fields && 'attachments' in op.fields)) throw new Error('a new item needs all fields')
      const free = op.tag !== undefined && ![...s.items.values()].some((i) => i.tag === op.tag)
      const tag = old ? old.tag : free ? op.tag! : s.nextTag
      s.nextTag = Math.max(s.nextTag, tag + 1)
      s.items.set(op.id, { id: op.id, tag, rev: ++s.seq, deleted: false, fields: { ...old?.fields, ...op.fields } as ItemFields })
    },
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://fake')
      const method = init?.method ?? 'GET'
      s.log.push(`${method} ${url.pathname}`)
      if (!s.signedIn) return Response.json({ error: 'Sign in' }, { status: 401 })
      if (url.pathname.startsWith('/api/blobs/')) {
        const hash = url.pathname.split('/').pop()!
        const bytes = s.blobs.get(hash)
        if (method === 'PUT') {
          s.blobs.set(hash, new Uint8Array(init!.body as ArrayBuffer))
          return new Response(null, { status: 204 })
        }
        if (!bytes) return new Response(null, { status: 404 })
        return new Response(method === 'HEAD' ? null : bytes)
      }
      if (url.pathname === '/api/changes') {
        const since = Number(url.searchParams.get('since'))
        return Response.json({ serverId: s.id, seq: s.seq, items: [...s.items.values()].filter((i) => i.rev > since) })
      }
      const { ops } = JSON.parse(init!.body as string) as PushRequest
      if (ops.length > MAX_OPS) return Response.json({ error: 'Too many ops' }, { status: 400 })
      s.pushes.push(ops)
      ops.forEach(s.apply)
      const during = s.during
      s.during = null
      during?.()
      if (s.loseNextPush) {
        s.loseNextPush = false
        throw new TypeError('connection lost')
      }
      return Response.json({ serverId: s.id, seq: s.seq, items: ops.flatMap((o) => s.items.get(o.id) ?? []) })
    }) as typeof fetch,
  }
  return s
}

const item = (id: string, tag: number, over: Partial<Item> = {}): Item => ({ ...normalizeItem({ id, tag, name: id }), ...over })

/** One browser: its data, sync state and the same mutations the store makes. */
function device(server: ReturnType<typeof fakeServer>, items: Item[] = []) {
  const inflight = new Set<string>()
  const d = {
    data: { items, nextTag: items.length + 1 } as Data,
    sync: freshState() as SyncState,
    edit(id: string, over: Partial<Item>) {
      d.data = { ...d.data, items: d.data.items.map((i) => (i.id === id ? { ...i, ...over } : i)) }
    },
    remove(id: string) {
      d.sync = recordRemoval(d.sync, id, inflight)
      d.data = { ...d.data, items: d.data.items.filter((i) => i.id !== id) }
    },
    run: () => syncRound(host, createApi(server.fetch)),
    names: () => d.data.items.map((i) => i.name).sort(),
  }
  const host: Host = {
    inflight,
    alive: () => true,
    read: () => d,
    commit: (data, sync) => {
      d.data = data
      d.sync = sync
    },
  }
  return d
}

async function pair() {
  const server = fakeServer()
  const one = device(server, [item('a', 1, { location: 'Desk' })])
  const two = device(server)
  await one.run()
  await two.run()
  return { server, one, two }
}

const file = { id: 'f1', name: 'invoice.pdf', type: 'application/pdf', data: 'data:application/pdf;base64,aGVsbG8=' }
const hello = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'

describe('syncRound', () => {
  it('merges an offline edit with a remote edit of another field', async () => {
    const { one, two } = await pair()
    one.edit('a', { location: 'Shelf' })
    two.edit('a', { name: 'Renamed' })
    await two.run()
    await one.run()
    await two.run()
    for (const d of [one, two]) expect(d.data.items[0]).toMatchObject({ name: 'Renamed', location: 'Shelf' })
  })

  it.each(['the edit syncs first', 'the delete syncs first'])('lets an edit beat a delete when %s', async (order) => {
    const { server, one, two } = await pair()
    one.edit('a', { location: 'Shelf' })
    two.remove('a')
    const [first, second] = order === 'the edit syncs first' ? [one, two] : [two, one]
    await first.run()
    await second.run()
    await first.run()
    expect(server.items.get('a')).toMatchObject({ deleted: false })
    for (const d of [one, two]) expect(d.data.items.map((i) => i.location)).toEqual(['Shelf'])
  })

  it('deletes an unchanged item everywhere', async () => {
    const { server, one, two } = await pair()
    one.remove('a')
    await one.run()
    await two.run()
    expect(server.items.get('a')!.deleted).toBe(true)
    expect(two.data.items).toEqual([])
  })

  it('can retry after a lost response without duplicating anything', async () => {
    const server = fakeServer()
    const one = device(server, [item('a', 1)])
    server.loseNextPush = true
    await expect(one.run()).rejects.toThrow('Could not reach')
    await one.run()
    expect(server.items.size).toBe(1)
    expect(one.names()).toEqual(['a'])
    one.remove('a')
    server.loseNextPush = true
    await expect(one.run()).rejects.toThrow()
    await one.run()
    expect(one.sync.deletions).toEqual({})
    expect(one.data.items).toEqual([])
  })

  it('uploads everything again to a new server and deletes nothing', async () => {
    const { server, one, two } = await pair()
    server.reset()
    one.edit('a', { location: 'Shelf' })
    await one.run()
    expect(one.sync).toMatchObject({ serverId: 's2' })
    expect(server.items.get('a')!.fields).toMatchObject({ name: 'a', location: 'Shelf' })
    server.reset()
    server.id = 's3'
    await two.run()
    expect(two.names()).toEqual(['a'])
  })

  it('sends no deletes from an empty local list', async () => {
    const { server, one } = await pair()
    one.data = { items: [], nextTag: 1 }
    await one.run()
    expect(server.items.get('a')!.deleted).toBe(false)
  })

  it('deletes nothing after an import resets the sync state', async () => {
    const { server, one } = await pair()
    one.data = { items: [item('b', 1)], nextTag: 2 }
    one.sync = freshState()
    await one.run()
    expect(server.pushes.flat().some((o) => o.op === 'delete')).toBe(false)
    expect(one.names()).toEqual(['a', 'b'])
    expect(new Set(one.data.items.map((i) => i.tag)).size).toBe(2)
  })

  it('does not lose edits, additions or removals made while a push is in flight', async () => {
    const server = fakeServer()
    const one = device(server, [item('a', 1), item('b', 2)])
    server.during = () => {
      one.edit('a', { name: 'a2' })
      one.remove('b')
      one.data = { ...one.data, items: [...one.data.items, item('c', 3)] }
    }
    await one.run()
    await one.run()
    expect(one.names()).toEqual(['a2', 'c'])
    expect(server.items.get('a')!.fields.name).toBe('a2')
    expect(server.items.get('b')!.deleted).toBe(true)
    expect(server.items.get('c')!.deleted).toBe(false)
  })

  it('splits a large upload into batches', async () => {
    const server = fakeServer()
    const one = device(server, Array.from({ length: MAX_OPS * 2 + 1 }, (_, n) => item(`i${n}`, n + 1)))
    await one.run()
    expect(server.pushes.map((p) => p.length)).toEqual([MAX_OPS, MAX_OPS, 1])
  })

  it('sends files as hashes, downloads them once and turns them back into data URLs', async () => {
    const server = fakeServer()
    const one = device(server, [item('a', 1, { attachments: [file] })])
    const two = device(server)
    await one.run()
    expect(server.items.get('a')!.fields.attachments).toEqual([{ id: 'f1', name: 'invoice.pdf', type: 'application/pdf', hash: hello, size: 5 }])
    expect(server.blobs.has(hello)).toBe(true)
    await two.run()
    expect(two.data.items[0].attachments).toEqual([file])
    two.edit('a', { name: 'x' })
    await two.run()
    server.log.length = 0
    await one.run()
    expect(server.log).not.toContain(`GET /api/blobs/${hello}`)
    expect(one.data.items[0].attachments).toEqual([file])
  })

  it('reports a 401 with its status and keeps local data', async () => {
    const server = fakeServer()
    const one = device(server, [item('a', 1)])
    server.signedIn = false
    await expect(one.run()).rejects.toMatchObject({ status: 401 })
    expect(one.names()).toEqual(['a'])
  })
})

describe('serial', () => {
  it('never runs twice at once, and runs again when asked during a run', async () => {
    let active = 0
    let runs = 0
    const go = serial(async () => {
      expect(++active).toBe(1)
      await Promise.resolve()
      runs++
      active--
    })
    await Promise.all([go(), go(), go()])
    expect(runs).toBe(2)
  })
})

it('keeps everything and syncs again after the server is restored from an older backup', async () => {
  const server = fakeServer()
  const one = device(server, [item('a', 1)])
  one.sync = { ...one.sync, signedInOnce: true, signedOut: false }
  await one.run()
  const backup = { seq: server.seq, items: new Map(server.items) }
  one.data = { items: [...one.data.items, item('b', 2)], nextTag: 3 }
  await one.run()
  server.seq = backup.seq
  server.items = new Map(backup.items)

  await one.run()

  expect(one.names()).toEqual(['a', 'b'])
  expect([...server.items.keys()].sort()).toEqual(['a', 'b'])
})

it('rounds numbers the server would refuse', async () => {
  const server = fakeServer()
  const one = device(server, [item('a', 1, { quantity: 2.5, warrantyMonths: 9999.2, price: -1, purchaseDate: '2026-02-30' })])
  one.sync = { ...one.sync, signedInOnce: true, signedOut: false }
  await one.run()
  expect(server.items.get('a')!.fields).toMatchObject({ quantity: 3, warrantyMonths: 1200, price: null, purchaseDate: '' })
})
