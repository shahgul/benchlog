import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { backup, KEEP } from './backup.ts'

const script = fileURLToPath(new URL('./backup.ts', import.meta.url))
let root: string, data: string, target: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'benchlog-backup-'))
  data = join(root, 'data')
  target = join(root, 'backups')
  mkdirSync(join(data, 'blobs', 'ab'), { recursive: true })
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function makeDb(): DatabaseSync {
  const db = new DatabaseSync(join(data, 'benchlog.db'))
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('kept')")
  return db
}

const run = (args: string[], env: Record<string, string>) =>
  spawnSync(process.execPath, [script, ...args], { env: { ...process.env, ...env }, encoding: 'utf8' })

test('copies an open database, including its log, and the blobs', () => {
  const db = makeDb() // left open, so the rows are still in the write-ahead log
  writeFileSync(join(data, 'blobs', 'ab', 'abcd'), 'invoice')
  writeFileSync(join(data, 'blobs', 'ab', 'half.tmp'), 'partial')
  const done = backup(data, target)
  db.close()
  const copy = new DatabaseSync(join(done, 'benchlog.db'), { readOnly: true })
  assert.deepEqual({ ...copy.prepare('SELECT v FROM t').get() }, { v: 'kept' })
  copy.close()
  assert.equal(readFileSync(join(done, 'blobs', 'ab', 'abcd'), 'utf8'), 'invoice')
  assert.equal(existsSync(join(done, 'blobs', 'ab', 'half.tmp')), false)
})

test(`keeps the newest ${KEEP} and leaves other files alone`, () => {
  makeDb().close()
  mkdirSync(join(target, 'keep-me'), { recursive: true })
  for (let day = 1; day <= KEEP + 3; day++) backup(data, target, new Date(Date.UTC(2026, 0, day)))
  const names = readdirSync(target).sort()
  assert.equal(names.length, KEEP + 1)
  assert.equal(names[0], 'benchlog-20260104T000000000Z')
  assert.ok(names.includes('keep-me'))
})

test('the command prints the snapshot path', () => {
  makeDb().close()
  const result = run([target], { BENCHLOG_DATA: data })
  assert.equal(result.status, 0, result.stderr)
  assert.ok(existsSync(join(result.stdout.trim(), 'benchlog.db')))
})

test('fails without creating a database when there is none', () => {
  const result = run([target], { BENCHLOG_DATA: data })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /No database/)
  assert.equal(existsSync(join(data, 'benchlog.db')), false)
})

test('a damaged database fails, leaves no partial copy and prunes nothing', () => {
  makeDb().close()
  for (let day = 1; day <= KEEP; day++) backup(data, target, new Date(Date.UTC(2026, 0, day)))
  writeFileSync(join(data, 'benchlog.db'), 'not a database'.repeat(1000))
  rmSync(join(data, 'benchlog.db-wal'), { force: true })
  const result = run([target], { BENCHLOG_DATA: data })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Backup failed/)
  assert.equal(readdirSync(target).length, KEEP)
})

test('refuses a target inside the blobs, a missing target and a missing BENCHLOG_DATA', () => {
  makeDb().close()
  for (const inside of [join(data, 'blobs'), join(data, 'blobs', 'backups')]) {
    assert.throws(() => backup(data, inside), /inside the blobs/)
  }
  assert.equal(run([], { BENCHLOG_DATA: data }).status, 1)
  assert.equal(run([target], { BENCHLOG_DATA: '' }).status, 1)
})
