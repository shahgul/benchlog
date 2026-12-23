// Snapshot of the database and the blobs.
//   BENCHLOG_DATA=<data dir> node scripts/backup.ts <target dir>
// Each run makes <target>/benchlog-<UTC time>/ with benchlog.db and blobs/, and keeps the newest 14.
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, join, relative, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'

export const KEEP = 14
const SNAPSHOT = /^benchlog-\d{8}T\d{9}Z$/

export function backup(dataDir: string, targetDir: string, now = new Date()): string {
  const data = resolve(dataDir)
  const target = resolve(targetDir)
  const source = join(data, 'benchlog.db')
  // Checked first: opening a missing database would create an empty one and "back it up".
  if (!existsSync(source) || !statSync(source).isFile()) throw new Error(`No database at ${source}.`)
  const blobs = join(data, 'blobs')
  const fromBlobs = relative(blobs, target)
  if (fromBlobs !== '..' && !fromBlobs.startsWith(`..${sep}`) && resolve(blobs, fromBlobs) === target) {
    throw new Error('The target directory must not be inside the blobs directory.')
  }

  process.umask(0o077)
  mkdirSync(target, { recursive: true })
  const name = `benchlog-${now.toISOString().replace(/[-:.]/g, '')}`
  const work = join(target, `.partial-${name}`)
  mkdirSync(work)
  try {
    const copy = join(work, 'benchlog.db')
    // Database first, blobs second: a blob is stored before any item refers to it,
    // so every blob the snapshot refers to is there to copy.
    const db = new DatabaseSync(source)
    try {
      db.exec('PRAGMA busy_timeout = 10000')
      db.prepare('VACUUM INTO ?').run(copy)
    } finally {
      db.close()
    }
    check(copy)
    mkdirSync(join(work, 'blobs'))
    if (existsSync(blobs)) {
      cpSync(blobs, join(work, 'blobs'), {
        recursive: true,
        // Skip uploads still in progress.
        filter: (path) => !basename(path).startsWith('.') && !path.endsWith('.tmp'),
      })
    }
    const done = join(target, name)
    renameSync(work, done)
    prune(target)
    return done
  } catch (error) {
    rmSync(work, { recursive: true, force: true })
    throw error
  }
}

function check(file: string): void {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const row = db.prepare('PRAGMA quick_check').get()
    if (row?.quick_check !== 'ok') throw new Error(`The copy of the database is damaged: ${row?.quick_check}`)
  } finally {
    db.close()
  }
}

function prune(target: string): void {
  const snapshots = readdirSync(target, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && SNAPSHOT.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  for (const old of snapshots.slice(0, -KEEP)) rmSync(join(target, old), { recursive: true, force: true })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const data = process.env.BENCHLOG_DATA
    const [target, ...rest] = process.argv.slice(2)
    if (!data) throw new Error('BENCHLOG_DATA is not set.')
    if (!target || rest.length) throw new Error('Usage: node scripts/backup.ts <target dir>')
    console.log(backup(data, target))
  } catch (error) {
    console.error(`Backup failed: ${(error as Error).message}`)
    process.exitCode = 1
  }
}
