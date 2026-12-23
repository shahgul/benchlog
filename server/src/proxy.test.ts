import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadConfig } from './config.ts'
import { PASSWORD, setup, tempDir } from './testing.ts'

test('a login proxy needs no password, and lets in only the owner', async () => {
  const config = loadConfig({ BENCHLOG_DATA: await tempDir(), BENCHLOG_OWNER: 'me' })
  const { app } = await setup({ owner: config.owner, passwordHash: '', sessionSecret: '' })
  const status = async (headers: Record<string, string>) => (await app.inject({ url: '/api/session', headers })).statusCode

  assert.equal(await status({}), 401)
  assert.equal(await status({ 'remote-user': 'someone-else' }), 401)
  assert.equal(await status({ 'remote-user': 'me' }), 200)
  assert.equal((await app.inject({ method: 'POST', url: '/api/login', payload: { password: PASSWORD } })).statusCode, 404)
  assert.deepEqual((await app.inject({ url: '/api/health' })).json(), { ok: true, proxy: true })
})

test('without a login proxy, Remote-User means nothing', async () => {
  const { app } = await setup()
  assert.equal((await app.inject({ url: '/api/session', headers: { 'remote-user': 'me' } })).statusCode, 401)
})
