// One sync round: upload missing files, push, then pull.
import type { Data } from '../types'
import type { Api } from './api'
import { hashes, hashItems, held, remember, sha256, toBytes, toDataUrl } from './blobs'
import { applyServer, planOps, resetForServer, type SyncState } from './merge'
import { MAX_BLOB_BYTES, MAX_OPS, type ItemFields, type Op, type WireItem } from './protocol'

export interface Host {
  /** The current data and sync state, including edits made a moment ago. */
  read: () => { data: Data; sync: SyncState }
  commit: (data: Data, sync: SyncState) => void
  /** False once the person signed out or replaced the list: the round must then change nothing. */
  alive: () => boolean
  /** Ids of new items being sent, for recordRemoval. */
  inflight: Set<string>
}

const attachmentsOf = (op: Op) => (op.op === 'put' ? (op.fields.attachments ?? []) : [])

/** Resolves with the names of items left behind because a file is too large. */
export async function syncRound(host: Host, api: Api): Promise<{ skipped: string[] }> {
  const skipped: string[] = []

  /** Downloads what is missing, then merges in one step so no edit slips in between. */
  async function apply(records: WireItem[], serverId: string, sent?: Map<string, ItemFields>, seq?: number) {
    await hashItems(host.read().data.items)
    const files = held(host.read().data.items)
    for (const record of records) {
      const { sync } = host.read()
      const stale = sync.serverId === serverId && record.rev < (sync.base[record.id]?.rev ?? 0)
      if (record.deleted || stale) continue
      for (const a of record.fields.attachments) {
        if (files.has(a.hash)) continue
        const bytes = await api.getBlob(a.hash)
        if ((await sha256(bytes)) !== a.hash) throw new Error(`The file “${a.name}” arrived damaged. Try again.`)
        const url = toDataUrl(bytes, a.type)
        await remember(url)
        files.set(a.hash, url)
      }
    }
    if (!host.alive()) return
    const { data, sync } = host.read()
    for (const [hash, url] of held(data.items)) files.set(hash, url)
    const next = applyServer(data, resetForServer(sync, serverId), records, { hashes, sent, dataFor: (a) => files.get(a.hash)! })
    // A seq asked for from a database that has since been replaced means nothing: stay at 0.
    const replaced = sync.serverId !== '' && sync.serverId !== serverId
    host.commit(next.data, seq === undefined || replaced ? next.state : { ...next.state, seq, lastSynced: Date.now() })
  }

  const start = host.read()
  // A create that was never answered cannot be deleted by rev, so the item will come back.
  const deletions = Object.fromEntries(Object.entries(start.sync.deletions).filter(([, rev]) => rev > 0))
  host.commit(start.data, { ...start.sync, deletions })

  // Asked first so that a new server database is noticed before anything is sent to it.
  let first = await api.changes(start.sync.seq)
  if (!host.alive()) return { skipped }
  // A lower seq means the server was restored from an older backup.
  const restored = first.serverId === start.sync.serverId && first.seq < start.sync.seq
  if (restored) first = await api.changes(0)
  if (!host.alive()) return { skipped }
  const before = host.read()
  const reset = restored || (before.sync.serverId !== '' && before.sync.serverId !== first.serverId)
  // Forgetting what the server held makes every local item be sent again.
  host.commit(before.data, restored ? { ...before.sync, seq: 0, base: {}, deletions: {} } : resetForServer(before.sync, first.serverId))

  const tried = new Set<string>()
  for (;;) {
    await hashItems(host.read().data.items)
    if (!host.alive()) return { skipped }
    const { data, sync } = host.read()
    const files = held(data.items)
    const ops: Op[] = []
    for (const op of planOps(data, sync, hashes)) {
      if (ops.length === MAX_OPS) break
      const key = `${op.op}:${op.id}`
      if (tried.has(key)) continue
      tried.add(key)
      if (attachmentsOf(op).some((a) => a.size > MAX_BLOB_BYTES)) skipped.push(data.items.find((i) => i.id === op.id)!.name)
      else ops.push(op)
    }
    if (!ops.length) break

    const sent = new Map<string, ItemFields>()
    for (const op of ops) {
      if (op.op !== 'put') continue
      sent.set(op.id, { ...sync.base[op.id]?.fields, ...op.fields } as ItemFields)
      if (!sync.base[op.id]) host.inflight.add(op.id)
    }
    try {
      const uploads = new Set(ops.flatMap(attachmentsOf).map((a) => a.hash))
      for (const hash of uploads) {
        if (!(await api.hasBlob(hash))) await api.putBlob(hash, toBytes(files.get(hash)!))
      }
      if (!host.alive()) return { skipped }
      const res = await api.push({ ops })
      if (!host.alive()) return { skipped }
      await apply(res.items, res.serverId, sent)
    } finally {
      host.inflight.clear()
    }
  }

  const pull = tried.size || reset ? await api.changes(host.read().sync.seq) : first
  if (!host.alive()) return { skipped }
  await apply(pull.items, pull.serverId, undefined, pull.seq)
  return { skipped }
}

/** Never runs `task` twice at once. A call during a run makes it run once more. */
export function serial(task: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null
  let again = false
  return () => {
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      do {
        again = false
        await task()
      } while (again)
    })().finally(() => {
      running = null
    })
    return running
  }
}
