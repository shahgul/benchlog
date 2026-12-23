import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./add-item.mjs', import.meta.url))
const TOKEN = 'test-token-not-a-secret'
const ITEM = { name: 'Test SSD', spec: '2 TB NVMe', art: 'ssd', category: 'Storage' }

let server, url, dir, reply
const requests = []

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'benchlog-add-'))
  server = createServer((request, response) => {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => {
      requests.push({ method: request.method, url: request.url, headers: request.headers, body: Buffer.concat(chunks).toString() })
      response.writeHead(reply.status, { 'content-type': 'application/json', ...reply.headers })
      response.end(JSON.stringify(reply.body))
    })
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  url = `http://127.0.0.1:${server.address().port}`
})

beforeEach(() => {
  requests.length = 0
  reply = { status: 200, body: { items: [] } }
})

after(async () => {
  server.closeAllConnections()
  server.close()
  await rm(dir, { recursive: true, force: true })
})

function run(args, { env = {}, stdin = '' } = {}) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [script, ...args], {
      env: { ...process.env, BENCHLOG_URL: url, BENCHLOG_AGENT_TOKEN: TOKEN, ...env },
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => (stdout += chunk))
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('close', (code) => done({ code, stdout, stderr }))
    child.stdin.end(stdin)
  })
}

test('search sends the token in a header and prints the items', async () => {
  reply = { status: 200, body: { items: [{ tag: 3, name: 'Test SSD' }] } }
  const result = await run(['search', 'test', 'ssd & more'])
  assert.equal(result.code, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), reply.body.items)
  assert.equal(requests[0].url, '/api/agent/items?q=test%20ssd%20%26%20more')
  assert.equal(requests[0].headers.authorization, `Bearer ${TOKEN}`)
})

test('add posts a file and stdin', async () => {
  reply = { status: 201, body: { id: 'a', tag: 7, ...ITEM } }
  const file = join(dir, 'item.json')
  await writeFile(file, `\uFEFF${JSON.stringify(ITEM)}`)
  for (const result of [await run(['add', file]), await run(['add', '-'], { stdin: JSON.stringify(ITEM) })]) {
    assert.equal(result.code, 0, result.stderr)
    assert.equal(JSON.parse(result.stdout).tag, 7)
  }
  assert.equal(requests.length, 2)
  assert.equal(requests[0].method, 'POST')
  assert.deepEqual(JSON.parse(requests[1].body), ITEM)
})

test('a duplicate prints the matches, explains allowDuplicate and exits 2', async () => {
  reply = { status: 409, body: { matches: [{ tag: 2, name: 'Old SSD' }] } }
  const result = await run(['add', '-'], { stdin: JSON.stringify(ITEM) })
  assert.equal(result.code, 2)
  assert.equal(JSON.parse(result.stdout)[0].name, 'Old SSD')
  assert.match(result.stderr, /"allowDuplicate": true/)
  assert.match(result.stderr, /owner confirms/)
  assert.equal(requests.length, 1)
})

test('server errors are clear and never show the token', async () => {
  reply = { status: 401, body: { error: `bad token ${TOKEN}` } }
  const result = await run(['search', 'x'])
  assert.equal(result.code, 1)
  assert.match(result.stderr, /401/)
  assert.match(result.stderr, /BENCHLOG_AGENT_TOKEN/)
  assert.doesNotMatch(result.stdout + result.stderr, new RegExp(TOKEN))
})

test('a token that cannot go in a header is not echoed', async () => {
  const result = await run(['search', 'x'], { env: { BENCHLOG_AGENT_TOKEN: 'abc\ndef' } })
  assert.equal(result.code, 1)
  assert.doesNotMatch(result.stderr, /abc|def/)
  assert.equal(requests.length, 0)
})

test('redirects are not followed', async () => {
  reply = { status: 302, body: {}, headers: { location: '/elsewhere' } }
  const result = await run(['search', 'x'])
  assert.equal(result.code, 1)
  assert.match(result.stderr, /redirect/)
  assert.equal(requests.length, 1)
})

test('refuses bad settings, input and usage before sending anything', async () => {
  const cases = [
    [['search', 'x'], { env: { BENCHLOG_URL: 'http://example.com' } }, /https/],
    [['search', 'x'], { env: { BENCHLOG_URL: 'http://localhost.example.com' } }, /https/],
    [['search', 'x'], { env: { BENCHLOG_URL: '' } }, /BENCHLOG_URL is not set/],
    [['search', 'x'], { env: { BENCHLOG_AGENT_TOKEN: '' } }, /BENCHLOG_AGENT_TOKEN is not set/],
    [['add', '-'], { stdin: 'nope' }, /not valid JSON/],
    [['add', '-'], { stdin: '[]' }, /one JSON object/],
    [['add', join(dir, 'missing.json')], {}, /Cannot read/],
    [['search'], {}, /Usage/],
  ]
  for (const [args, options, message] of cases) {
    const result = await run(args, options)
    assert.equal(result.code, 1)
    assert.match(result.stderr, message)
  }
  assert.equal(requests.length, 0)
})

test('an unreachable server fails and warns that an add is uncertain', async () => {
  const result = await run(['add', '-'], { env: { BENCHLOG_URL: 'http://127.0.0.1:1' }, stdin: JSON.stringify(ITEM) })
  assert.equal(result.code, 1)
  assert.match(result.stderr, /Cannot reach Benchlog/)
  assert.match(result.stderr, /search before trying again/)
})
