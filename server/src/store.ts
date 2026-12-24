// The database. node:sqlite is synchronous, so a transaction cannot interleave with another request.
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { isDeepStrictEqual } from 'node:util'
import { ADDED_FIELDS } from '../../app/src/sync/protocol.ts'
import type { AgentCreate, AgentItem, ChangesResponse, ItemFields, Op, PushResponse, WireItem } from '../../app/src/sync/protocol.ts'
import { bad } from './errors.ts'
import { FIELD_NAMES } from './validate.ts'

export type Actor = 'owner' | 'agent'
type Action = 'create' | 'update' | 'revive' | 'delete'

interface Row {
  id: string
  tag: number
  rev: number
  deleted: number
  fields: string
}

const read = (row: Row): ItemFields => ({ ...ADDED_FIELDS, ...(JSON.parse(row.fields) as ItemFields) })

const toWire = (row: Row): WireItem => ({
  id: row.id,
  tag: row.tag,
  rev: row.rev,
  deleted: row.deleted === 1,
  fields: read(row),
})

const toAgentItem = ({ id, tag, fields }: WireItem): AgentItem => {
  const { name, spec, category, brand, model, serial, location, status, person } = fields
  return { id, tag, name, spec, category, brand, model, serial, location, status, person }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function openStore(dataDir: string, now: () => number) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dataDir, 'benchlog.db'))
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    -- Rows are never removed, so a unique tag is also a tag that is never reused.
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY, tag INTEGER NOT NULL UNIQUE, rev INTEGER NOT NULL, deleted INTEGER NOT NULL, fields TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS items_rev ON items (rev);
    CREATE TABLE IF NOT EXISTS audit (time TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, item_id TEXT NOT NULL) STRICT;
  `)
  const init = db.prepare('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)')
  init.run('serverId', randomUUID())
  init.run('seq', '0')
  init.run('nextTag', '1')

  const readMeta = db.prepare('SELECT value FROM meta WHERE key = ?')
  const writeMeta = db.prepare('UPDATE meta SET value = ? WHERE key = ?')
  const byId = db.prepare('SELECT * FROM items WHERE id = ?')
  const byTag = db.prepare('SELECT 1 FROM items WHERE tag = ?')
  const since = db.prepare('SELECT * FROM items WHERE rev > ? ORDER BY rev')
  const live = db.prepare('SELECT * FROM items WHERE deleted = 0 ORDER BY tag')
  const insert = db.prepare('INSERT INTO items (id, tag, rev, deleted, fields) VALUES (?, ?, ?, 0, ?)')
  const update = db.prepare('UPDATE items SET rev = ?, deleted = ?, fields = ? WHERE id = ?')
  const log = db.prepare('INSERT INTO audit (time, actor, action, item_id) VALUES (?, ?, ?, ?)')

  const meta = (key: string) => (readMeta.get(key) as { value: string }).value
  const find = (id: string) => byId.get(id) as unknown as Row | undefined
  const rows = (found: unknown[]) => (found as Row[]).map(toWire)

  function transaction<T>(run: () => T): T {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = run()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  /** Records a change and returns its sequence number. */
  function change(actor: Actor, action: Action, id: string): number {
    const seq = Number(meta('seq')) + 1
    writeMeta.run(String(seq), 'seq')
    log.run(new Date(now()).toISOString(), actor, action, id)
    return seq
  }

  function create(actor: Actor, id: string, wanted: number | undefined, fields: ItemFields) {
    let next = Number(meta('nextTag'))
    let tag = wanted
    if (tag === undefined || byTag.get(tag)) {
      // The counter is above every tag ever stored.
      tag = next
    }
    next = Math.max(next, tag + 1)
    writeMeta.run(String(next), 'nextTag')
    insert.run(id, tag, change(actor, 'create', id), JSON.stringify(fields))
  }

  function apply(actor: Actor, op: Op) {
    const row = find(op.id)
    if (op.op === 'delete') {
      if (row && !row.deleted && row.rev <= op.baseRev) update.run(change(actor, 'delete', op.id), 1, row.fields, op.id)
      return
    }
    if (!row) {
      if (FIELD_NAMES.some((name) => !(name in ADDED_FIELDS) && !Object.hasOwn(op.fields, name))) throw bad('A put that creates an item must include every field.')
      create(actor, op.id, op.tag, { ...ADDED_FIELDS, ...op.fields } as ItemFields)
      return
    }
    const before = read(row)
    const after = { ...before, ...op.fields }
    if (!row.deleted && isDeepStrictEqual(before, after)) return
    update.run(change(actor, row.deleted ? 'revive' : 'update', op.id), 0, JSON.stringify(after), op.id)
  }

  return {
    push(actor: Actor, ops: Op[]): PushResponse {
      return transaction(() => {
        for (const op of ops) apply(actor, op)
        const items: WireItem[] = []
        for (const id of new Set(ops.map((op) => op.id))) {
          const row = find(id)
          if (row) items.push(toWire(row))
        }
        return { serverId: meta('serverId'), seq: Number(meta('seq')), items }
      })
    },

    changes(from: number): ChangesResponse {
      return { serverId: meta('serverId'), seq: Number(meta('seq')), items: rows(since.all(from)) }
    },

    search(query: string): AgentItem[] {
      const needle = query.trim().toLowerCase()
      return rows(live.all())
        .filter(({ fields: f }) => [f.name, f.spec, f.brand, f.model, f.serial, f.location, f.person].some((v) => v.toLowerCase().includes(needle)))
        .slice(0, 50)
        .map(toAgentItem)
    },

    /** Adds an item unless it looks like one that exists. */
    agentAdd({ allowDuplicate, ...given }: AgentCreate): { created: AgentItem } | { matches: AgentItem[] } {
      return transaction(() => {
        const fields: ItemFields = {
          ...ADDED_FIELDS,
          use: 'use',
          brand: '',
          model: '',
          serial: '',
          quantity: 1,
          purchaseDate: '',
          price: null,
          store: '',
          warrantyMonths: 0,
          location: '',
          notes: '',
          ...given,
          attachments: [],
          createdAt: now(),
        }
        if (!allowDuplicate) {
          const matches = rows(live.all()).filter(
            ({ fields: f }) =>
              (fields.serial.trim() !== '' && same(f.serial, fields.serial)) ||
              (fields.brand.trim() !== '' && fields.model.trim() !== '' && same(f.brand, fields.brand) && same(f.model, fields.model)),
          )
          if (matches.length) return { matches: matches.map(toAgentItem) }
        }
        const id = randomUUID()
        create('agent', id, undefined, fields)
        return { created: toAgentItem(toWire(find(id)!)) }
      })
    },

    close: () => db.close(),
  }
}

export type Store = ReturnType<typeof openStore>
