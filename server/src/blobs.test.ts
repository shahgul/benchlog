import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { it } from 'node:test'
import { MAX_BLOB_BYTES } from '../../app/src/sync/protocol.ts'
import { sha256 } from './auth.ts'
import { signedIn } from './testing.ts'

async function blobs() {
  const context = await signedIn()
  const headers = { ...context.headers, 'content-type': 'application/octet-stream' }
  const upload = (hash: string, payload: Buffer) => context.app.inject({ method: 'PUT', url: `/api/blobs/${hash}`, headers, payload })
  return { ...context, upload, files: () => readdir(join(context.config.dataDir, 'blobs')) }
}

it('stores bytes under their hash and serves them as a download', async () => {
  const { app, headers, upload, files } = await blobs()
  const bytes = Buffer.from('<script>alert(1)</script>')
  const hash = sha256(bytes)
  const url = `/api/blobs/${hash}`
  assert.equal((await app.inject({ method: 'HEAD', url, headers })).statusCode, 404)
  assert.equal((await upload(hash, bytes)).statusCode, 204)
  assert.equal((await upload(hash, bytes)).statusCode, 204)
  const head = await app.inject({ method: 'HEAD', url, headers })
  assert.deepEqual([head.statusCode, head.headers['content-length']], [200, String(bytes.length)])
  const got = await app.inject({ url, headers })
  assert.deepEqual(got.rawPayload, bytes)
  assert.equal(got.headers['content-type'], 'application/octet-stream')
  assert.equal(got.headers['content-disposition'], `attachment; filename="${hash}"`)
  assert.equal(got.headers['x-content-type-options'], 'nosniff')
  assert.deepEqual(await files(), [hash])
})

it('rejects a wrong hash, a bad name and too many bytes', async () => {
  const { app, headers, upload, files } = await blobs()
  const bytes = Buffer.from('abc')
  assert.equal((await upload('a'.repeat(64), bytes)).statusCode, 400)
  for (const hash of [sha256(bytes).toUpperCase(), '..%2f..%2fbenchlog.db', 'abc']) {
    assert.equal((await upload(hash, bytes)).statusCode, 400, hash)
    assert.equal((await app.inject({ url: `/api/blobs/${hash}`, headers })).statusCode, 400, hash)
  }
  const big = Buffer.alloc(MAX_BLOB_BYTES + 1)
  assert.equal((await upload(sha256(big), big)).statusCode, 400)
  assert.deepEqual(await files(), [])
  const full = Buffer.alloc(MAX_BLOB_BYTES)
  assert.equal((await upload(sha256(full), full)).statusCode, 204)
})
