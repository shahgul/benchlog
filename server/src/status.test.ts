import assert from 'node:assert/strict'
import { it } from 'node:test'
import { fields, put, signedIn, TOKEN } from './testing.ts'

const authorization = `Bearer ${TOKEN}`

it('lets a browser that predates item status still create items', async () => {
  const { push, changes } = await signedIn()
  const { status: _s, person: _p, statusDate: _d, salePrice: _v, ...before } = fields()
  const reply = await push([{ op: 'put', id: 'a', fields: before }])
  assert.equal(reply.statusCode, 200)
  const [item] = (await changes(0)).items
  assert.deepEqual([item.fields.status, item.fields.person, item.fields.statusDate, item.fields.salePrice], ['owned', '', '', null])
})

it('keeps a status through an edit that does not mention it', async () => {
  const { push, changes } = await signedIn()
  await push([put('a', { status: 'given', person: 'Sam' })])
  await push([{ op: 'put', id: 'a', fields: { name: 'Old laptop' } }])
  const [item] = (await changes(0)).items
  assert.deepEqual([item.fields.status, item.fields.person], ['given', 'Sam'])
})

it('refuses a status it does not know', async () => {
  const { push } = await signedIn()
  assert.equal((await push([put('a', { status: 'stolen' as never })])).statusCode, 400)
})

it('lets an agent add with a status and finds it by person', async () => {
  const { app } = await signedIn()
  const made = await app.inject({
    method: 'POST',
    url: '/api/agent/items',
    headers: { authorization },
    payload: { name: 'Watch', spec: '40 mm', art: 'box', category: 'Other', person: 'Wife' },
  })
  assert.equal(made.statusCode, 201)
  const found = (await app.inject({ url: '/api/agent/items?q=wife', headers: { authorization } })).json().items
  assert.deepEqual([found[0].status, found[0].person], ['owned', 'Wife'])
})
