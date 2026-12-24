import assert from 'node:assert/strict'
import { it } from 'node:test'
import { put, signedIn, TOKEN } from './testing.ts'

const authorization = `Bearer ${TOKEN}`

async function agent() {
  const context = await signedIn()
  const add = (payload: object) => context.app.inject({ method: 'POST', url: '/api/agent/items', headers: { authorization }, payload })
  const search = async (q: string) =>
    (await context.app.inject({ url: `/api/agent/items?q=${encodeURIComponent(q)}`, headers: { authorization } })).json().items
  return { ...context, add, search }
}

const camera = { name: 'Camera', spec: '24 MP', art: 'camera', category: 'Camera' }

it('creates an item with defaults', async () => {
  const { add, changes, clock } = await agent()
  const reply = await add(camera)
  assert.equal(reply.statusCode, 201)
  const made = reply.json()
  assert.match(made.id, /^[0-9a-f-]{36}$/)
  assert.deepEqual(made, { id: made.id, tag: 1, name: 'Camera', spec: '24 MP', category: 'Camera', brand: '', model: '', serial: '', location: '', status: 'owned', person: '' })
  const [item] = (await changes(0)).items
  assert.deepEqual(item.fields, {
    ...camera,
    use: 'use',
    brand: '',
    model: '',
    serial: '',
    quantity: 1,
    purchaseDate: '',
    price: null,
    store: '',
    warrantyMonths: 0,
    noWarranty: false,
    pos: 0,
    location: '',
    notes: '',
    attachments: [],
    status: 'owned',
    person: '',
    statusDate: '',
    salePrice: null,
    createdAt: clock.time,
  })
})

it('reports a duplicate serial, or brand and model, unless allowed', async () => {
  const { add } = await agent()
  await add({ ...camera, brand: 'Acme', model: 'X1', serial: 'SN-1' })
  for (const other of [{ serial: 'sn-1' }, { brand: 'acme ', model: 'x1', serial: 'SN-2' }]) {
    const reply = await add({ ...camera, ...other })
    assert.equal(reply.statusCode, 409)
    assert.equal(reply.json().matches[0].serial, 'SN-1')
  }
  assert.equal((await add({ ...camera, serial: 'SN-1', allowDuplicate: true })).statusCode, 201)
  assert.equal((await add({ ...camera, brand: 'Acme' })).statusCode, 201)
  assert.equal((await add({ ...camera, brand: 'Acme' })).statusCode, 201)
})

it('searches the listed fields, skips deleted items and stops at 50', async () => {
  const { push, search } = await agent()
  await push([
    put('a', { name: 'Alpha', location: 'Blue drawer', notes: 'hidden-note' }),
    put('b', { name: 'Beta', serial: 'ZZ9' }),
    put('c', { name: 'Gone', serial: 'ZZ9' }),
    ...Array.from({ length: 60 }, (_, i) => put(`m${i}`, { name: 'Many' })),
  ])
  await push([{ op: 'delete', id: 'c', baseRev: 1000 }])
  assert.deepEqual((await search('blue DRAW')).map((i: { id: string }) => i.id), ['a'])
  assert.deepEqual((await search('zz9')).map((i: { id: string }) => i.id), ['b'])
  assert.deepEqual(await search('hidden-note'), [])
  assert.equal((await search('many')).length, 50)
})

it('rejects bad input', async () => {
  const { app, add, search } = await agent()
  for (const body of [
    {},
    { ...camera, name: '  ' },
    { ...camera, spec: undefined },
    { ...camera, art: undefined },
    { ...camera, category: 'Car' },
    { ...camera, attachments: [] },
    { ...camera, createdAt: 1 },
    { ...camera, tag: 4 },
    { ...camera, allowDuplicate: 'yes' },
    { ...camera, purchaseDate: 'yesterday' },
  ]) {
    assert.equal((await add(body)).statusCode, 400, JSON.stringify(body))
  }
  for (const url of ['/api/agent/items', '/api/agent/items?q=a&q=b', '/api/agent/items?q=a&x=1']) {
    assert.equal((await app.inject({ url, headers: { authorization } })).statusCode, 400, url)
  }
  assert.deepEqual(await search(''), [])
})
