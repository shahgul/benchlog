import assert from 'node:assert/strict'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { it } from 'node:test'
import { MAX_OPS, type WireItem } from '../../app/src/sync/protocol.ts'
import { fields, put, signedIn } from './testing.ts'

const one = async (reply: Promise<{ json(): { items: WireItem[] } }>) => (await reply).json().items[0]!

it('creates an item and lists it in changes', async () => {
  const { push, changes } = await signedIn()
  const body = (await push([put('a')])).json()
  assert.equal(body.seq, 1)
  assert.deepEqual(body.items, [{ id: 'a', tag: 1, rev: 1, deleted: false, fields: fields() }])
  assert.deepEqual(await changes(0), body)
  assert.deepEqual((await changes(1)).items, [])
})

it('replaces only the fields present, and does not bump rev for no change', async () => {
  const { push } = await signedIn()
  await push([put('a')])
  const edited = await one(push([{ op: 'put', id: 'a', fields: { location: 'Shelf' } }]))
  assert.equal(edited.rev, 2)
  assert.deepEqual(edited.fields, fields({ location: 'Shelf' }))
  const again = (await push([{ op: 'put', id: 'a', tag: 9, fields: { location: 'Shelf' } }, put('a', { location: 'Shelf' })])).json()
  assert.equal(again.seq, 2)
  assert.equal(again.items.length, 1)
  assert.equal(again.items[0].tag, 1)
})

it('soft deletes only when unchanged since baseRev, and an edit revives', async () => {
  const { push, changes } = await signedIn()
  await push([put('a')])
  await push([{ op: 'put', id: 'a', fields: { name: 'Edited' } }])
  const stale = await one(push([{ op: 'delete', id: 'a', baseRev: 1 }]))
  assert.equal(stale.deleted, false)
  const gone = await one(push([{ op: 'delete', id: 'a', baseRev: 2 }]))
  assert.deepEqual([gone.deleted, gone.rev], [true, 3])
  assert.equal((await changes(2)).items[0].deleted, true)
  assert.equal((await push([{ op: 'delete', id: 'a', baseRev: 3 }])).json().seq, 3)
  const back = await one(push([{ op: 'put', id: 'a', fields: {} }]))
  assert.deepEqual([back.deleted, back.rev, back.tag], [false, 4, 1])
})

it('ignores a delete of an unknown id', async () => {
  const { push } = await signedIn()
  const body = (await push([{ op: 'delete', id: 'ghost', baseRev: 5 }])).json()
  assert.deepEqual([body.seq, body.items], [0, []])
})

it('keeps a free tag and never reuses one', async () => {
  const { push } = await signedIn()
  const tag = async (id: string, wanted?: number) => (await one(push([put(id, {}, wanted)]))).tag
  assert.equal(await tag('a', 7), 7)
  assert.equal(await tag('b'), 8)
  assert.equal(await tag('c', 3), 3)
  assert.equal(await tag('d', 7), 9)
  await push([{ op: 'delete', id: 'd', baseRev: 100 }])
  assert.equal(await tag('e', 9), 10)
  assert.equal(await tag('f'), 11)
})

it('keeps the server id and data across a restart', async () => {
  const first = await signedIn()
  const before = (await first.push([put('a')])).json()
  await first.app.close()
  const second = await signedIn({ dataDir: first.config.dataDir })
  assert.deepEqual(await second.changes(0), before)
  assert.notEqual((await (await signedIn()).changes(0)).serverId, before.serverId)
})

it('records who did what in the audit table', async () => {
  const { push, app, config } = await signedIn()
  await push([put('a')])
  await push([{ op: 'delete', id: 'a', baseRev: 1 }])
  await push([{ op: 'put', id: 'a', fields: { name: 'Back' } }])
  await app.close()
  const db = new DatabaseSync(join(config.dataDir, 'benchlog.db'))
  const log = db.prepare('SELECT actor, action, item_id FROM audit').all()
  db.close()
  assert.deepEqual(
    log.map((r) => `${r.actor} ${r.action} ${r.item_id}`),
    ['owner create a', 'owner delete a', 'owner revive a'],
  )
})

it('rejects anything outside the contract and applies nothing', async () => {
  const { push, changes, app, headers } = await signedIn()
  const file = { id: 'f', name: 'x.pdf', type: 'application/pdf', hash: 'a'.repeat(64), size: 1 }
  const bad: unknown[] = [
    { op: 'move', id: 'b', fields: {} },
    null,
    put('../b'),
    { ...put('b'), extra: 1 },
    { op: 'put', id: 'b', fields: { ...fields(), colour: 'red' } },
    { op: 'put', id: 'b', fields: { ...fields(), constructor: 'x' } },
    { op: 'put', id: 'b', fields: { name: 'only a name' } },
    put('b', { quantity: 0 }),
    put('b', { quantity: 1.5 }),
    put('b', { price: -1 }),
    put('b', { price: '5' as never }),
    put('b', { warrantyMonths: -1 }),
    put('b', { purchaseDate: '2026-02-30' }),
    put('b', { purchaseDate: '31-01-2026' }),
    put('b', { art: 'car' as never }),
    put('b', { category: 'Car' as never }),
    put('b', { use: 'sell' as never }),
    put('b', { notes: 'x'.repeat(20_001) }),
    put('b', { name: 5 as never }),
    put('b', { attachments: [{ ...file, hash: 'A'.repeat(64) }] }),
    put('b', { attachments: [{ ...file, hash: '../x' }] }),
    put('b', { attachments: [{ ...file, size: 4 * 1024 * 1024 + 1 }] }),
    put('b', { attachments: [{ ...file, data: 'data:,' } as never] }),
    put('b', {}, 0),
    { op: 'delete', id: 'a' },
    { op: 'delete', id: 'a', baseRev: -1 },
  ]
  for (const op of bad) {
    const reply = await push([put('a'), op])
    assert.equal(reply.statusCode, 400, JSON.stringify(op)?.slice(0, 200))
    assert.equal(typeof reply.json().error, 'string')
  }
  assert.equal((await push(Array.from({ length: MAX_OPS + 1 }, (_, i) => put(`i${i}`)))).statusCode, 400)
  assert.equal((await push('nope')).statusCode, 400)
  const huge = await push([put('a', { notes: 'x'.repeat(9 * 1024 * 1024) })])
  assert.equal(huge.statusCode, 400)
  for (const payload of ['{', '{"ops":[],"__proto__":{}}', '{"ops":[],"more":1}', '']) {
    const reply = await app.inject({ method: 'POST', url: '/api/push', headers: { ...headers, 'content-type': 'application/json' }, payload })
    assert.equal(reply.statusCode, 400, payload)
  }
  for (const url of ['/api/changes', '/api/changes?since=-1', '/api/changes?since=x', '/api/changes?since=0&all=1']) {
    assert.equal((await app.inject({ url, headers })).statusCode, 400, url)
  }
  assert.deepEqual((await changes(0)).items, [])
  assert.equal((await push(Array.from({ length: MAX_OPS }, (_, i) => put(`i${i}`)))).statusCode, 200)
})
