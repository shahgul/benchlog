import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { it } from 'node:test'
import { execFileSync } from 'node:child_process'
import { hashPassword, verifyPassword } from './auth.ts'
import { ConfigError, loadConfig } from './config.ts'
import { login, PASSWORD, setup, signedIn, tempDir, TOKEN } from './testing.ts'

const HASH = 'a'.repeat(64)

it('answers health without a session', async () => {
  const { app } = await setup()
  const reply = await app.inject({ url: '/api/health' })
  assert.deepEqual(reply.json(), { ok: true })
})

it('denies every other api route without a session', async () => {
  const { app } = await setup()
  const routes = [
    ['GET', '/api/session'],
    ['POST', '/api/logout'],
    ['POST', '/api/push'],
    ['GET', '/api/changes?since=0'],
    ['PUT', `/api/blobs/${HASH}`],
    ['HEAD', `/api/blobs/${HASH}`],
    ['GET', `/api/blobs/${HASH}`],
    ['GET', `/%61pi/blobs/${HASH}`],
    ['GET', '/api/nothing'],
    ['DELETE', '/api/push'],
  ] as const
  for (const [method, url] of routes) {
    assert.equal((await app.inject({ method, url })).statusCode, 401, `${method} ${url}`)
  }
})

it('signs in with a locked-down cookie that expires after 30 days', async () => {
  const { app, clock } = await setup()
  const reply = await login(app)
  assert.equal(reply.statusCode, 204)
  const set = String(reply.headers['set-cookie'])
  for (const flag of ['HttpOnly', 'SameSite=Strict', 'Secure', 'Max-Age=2592000', 'Path=/']) assert.ok(set.includes(flag), flag)
  const headers = { cookie: set.split(';')[0]! }
  assert.equal((await app.inject({ url: '/api/session', headers })).statusCode, 200)
  clock.time += 30 * 24 * 60 * 60 * 1000
  assert.equal((await app.inject({ url: '/api/session', headers })).statusCode, 401)
})

it('leaves Secure off only with the insecure flag', async () => {
  const { app } = await setup({ insecureCookie: true })
  assert.ok(!String((await login(app)).headers['set-cookie']).includes('Secure'))
})

it('rejects a wrong password and a tampered cookie', async () => {
  const { app, cookie } = await signedIn()
  assert.equal((await login(app, 'nope')).statusCode, 401)
  const [name, value] = cookie.split('=') as [string, string]
  const [expires, signature] = value.split('.') as [string, string]
  const later = `${name}=${Number(expires) + 1}.${signature}`
  assert.equal((await app.inject({ url: '/api/session', headers: { cookie: later } })).statusCode, 401)
})

it('clears the cookie on logout', async () => {
  const { app, headers } = await signedIn()
  const reply = await app.inject({ method: 'POST', url: '/api/logout', headers })
  assert.equal(reply.statusCode, 204)
  assert.match(String(reply.headers['set-cookie']), /benchlog_session=; .*Max-Age=0/)
})

it('limits failed logins, even with the right password, for 15 minutes', async () => {
  const { app, clock } = await setup()
  for (let i = 0; i < 10; i++) assert.equal((await login(app, 'wrong')).statusCode, 401)
  const blocked = await login(app)
  assert.equal(blocked.statusCode, 429)
  assert.ok(Number(blocked.headers['retry-after']) > 0)
  clock.time += 15 * 60 * 1000
  assert.equal((await login(app)).statusCode, 204)
})

it('limits parallel guesses too', async () => {
  const { app } = await setup()
  const replies = await Promise.all(Array.from({ length: 15 }, () => login(app, 'wrong')))
  assert.equal(replies.filter((r) => r.statusCode === 429).length, 5)
})

it('limits failed agent tokens', async () => {
  const { app } = await setup()
  const search = (token: string) => app.inject({ url: '/api/agent/items?q=', headers: { authorization: `Bearer ${token}` } })
  for (let i = 0; i < 10; i++) assert.equal((await search('wrong')).statusCode, 401)
  assert.equal((await search(TOKEN)).statusCode, 429)
})

it('keeps the agent token and the session cookie apart', async () => {
  const { app, headers } = await signedIn()
  const authorization = `Bearer ${TOKEN}`
  assert.equal((await app.inject({ url: '/api/agent/items?q=', headers })).statusCode, 401)
  assert.equal((await app.inject({ url: '/api/changes?since=0', headers: { authorization } })).statusCode, 401)
  assert.equal((await app.inject({ url: '/api/session', headers: { authorization } })).statusCode, 401)
})

it('disables the agent routes without a token hash', async () => {
  const { app } = await setup({ agentTokenHash: undefined })
  const reply = await app.inject({ url: '/api/agent/items?q=', headers: { authorization: `Bearer ${TOKEN}` } })
  assert.equal(reply.statusCode, 404)
})

it('rejects a state change from another origin', async () => {
  const { app, headers } = await signedIn()
  const push = (extra: Record<string, string>) =>
    app.inject({ method: 'POST', url: '/api/push', headers: { ...headers, host: 'bench.test', ...extra }, payload: { ops: [] } })
  assert.equal((await push({})).statusCode, 200)
  assert.equal((await push({ origin: 'https://bench.test' })).statusCode, 200)
  assert.equal((await push({ origin: 'https://evil.test' })).statusCode, 403)
  assert.equal((await push({ origin: 'null' })).statusCode, 403)
})

it('uses the configured origin instead of the host', async () => {
  const { app } = await setup({ origin: 'https://bench.example' })
  const from = (origin: string) =>
    app.inject({ method: 'POST', url: '/api/login', headers: { origin, host: 'inner:1' }, payload: { password: PASSWORD } })
  assert.equal((await from('https://bench.example')).statusCode, 204)
  assert.equal((await from('http://inner:1')).statusCode, 403)
})

it('logs no passwords, ids or query strings', async () => {
  const { app, headers, lines } = await signedIn()
  await app.inject({ url: '/api/changes?since=424242', headers })
  await app.inject({ url: `/api/blobs/${HASH}`, headers })
  assert.ok(lines.length >= 3)
  for (const secret of [PASSWORD, '424242', HASH, headers.cookie]) assert.ok(!lines.join('\n').includes(secret))
})

it('serves the built app with an index.html fallback and nothing outside it', async () => {
  const dir = await tempDir()
  const root = join(dir, 'dist')
  await mkdir(join(root, 'assets'), { recursive: true })
  await writeFile(join(root, 'index.html'), '<p>app</p>')
  await writeFile(join(root, 'assets', 'a.js'), 'js')
  await writeFile(join(root, '.env'), 'hidden')
  await writeFile(join(dir, 'secret.txt'), 'secret')
  const { app } = await setup({ staticDir: root })
  for (const url of ['/', '/items/1/edit?x=1', '/.env', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/..%5csecret.txt', '/%']) {
    const reply = await app.inject({ url })
    if (url === '/%') assert.equal(reply.statusCode, 400)
    else assert.equal(reply.body, '<p>app</p>', url)
  }
  const asset = await app.inject({ url: '/assets/a.js' })
  assert.equal(asset.body, 'js')
  assert.match(String(asset.headers['cache-control']), /immutable/)
  assert.equal((await app.inject({ url: '/api/nothing' })).statusCode, 401)
  assert.equal((await app.inject({ method: 'POST', url: '/' })).statusCode, 404)
})

it('refuses to start on missing or weak settings', async () => {
  const good = {
    BENCHLOG_DATA: 'data',
    BENCHLOG_PASSWORD_HASH: await hashPassword(PASSWORD, 2 ** 14),
    BENCHLOG_SESSION_SECRET: 'abcdefghijklmnopqrstuvwxyz0123456789',
  }
  const config = loadConfig(good)
  assert.equal(config.port, 8787)
  assert.equal(config.host, '127.0.0.1')
  assert.equal(config.agentTokenHash, undefined)
  const wrong: [string, string | undefined][] = [
    ['BENCHLOG_DATA', undefined],
    ['BENCHLOG_PASSWORD_HASH', 'plaintext'],
    ['BENCHLOG_PASSWORD_HASH', good.BENCHLOG_PASSWORD_HASH.replace('16384', '1024')],
    ['BENCHLOG_SESSION_SECRET', 'short'],
    ['BENCHLOG_SESSION_SECRET', 'x'.repeat(40)],
    ['BENCHLOG_AGENT_TOKEN_HASH', 'abc'],
    ['BENCHLOG_STATIC', 'no-such-folder'],
    ['BENCHLOG_ORIGIN', 'https://a.test/path'],
    ['PORT', 'eighty'],
  ]
  for (const [name, value] of wrong) {
    assert.throws(() => loadConfig({ ...good, [name]: value }), (e) => e instanceof ConfigError && e.message.includes(name), name)
  }
})

it('makes values with hash-secret that the server accepts', async () => {
  const run = (args: string[], input = '') =>
    execFileSync(process.execPath, ['scripts/hash-secret.ts', ...args], { input, encoding: 'utf8', stdio: 'pipe' })
  const out = run(['password'], `\uFEFF${PASSWORD}\r\n`)
  const hash = /BENCHLOG_PASSWORD_HASH=(\S+)/.exec(out)![1]!
  assert.ok(!hash.includes('$'))
  assert.ok(await verifyPassword(PASSWORD, hash))
  assert.match(run(['token']), /BENCHLOG_AGENT_TOKEN_HASH=[0-9a-f]{64}/)
  assert.throws(() => run(['password', PASSWORD]))
  assert.throws(() => run(['password'], 'short'))
})
