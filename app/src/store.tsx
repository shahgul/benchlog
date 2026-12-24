import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { get, set, setMany } from 'idb-keyval'
import { normalizeData } from './item'
import { ApiError, createApi } from './sync/api'
import { connect, hasNews, mayConnect, turnedOff } from './sync/auto'
import { serial, syncRound, type Host } from './sync/engine'
import { freshState, isOn, recordRemoval, type SyncState } from './sync/merge'
import type { Data, Draft, Item } from './types'

const KEY = 'benchlog-v1'
const SYNC_KEY = 'benchlog-sync-v1'
const empty: Data = { items: [], nextTag: 1 }
/** Sync has never been used here, so nothing is stored for it and no request is made. */
const never = freshState()
/** How long after a change before it is sent. */
const DELAY = 3000
/** How often an open, visible page asks the server for news. */
const POLL = 15_000
const EXPIRED = 'Your sign-in has expired. Your list is saved here, and syncing carries on once you sign in again.'
const api = createApi()

export interface Sync {
  state: SyncState
  busy: boolean
  /** Why the last attempt failed, or ''. */
  error: string
  /** The server no longer accepts this sign-in. Sync stays on and resumes after signing in. */
  expired: boolean
  /** No password when a login proxy has already signed the visitor in. */
  signIn: (password?: string) => Promise<void>
  /** Agrees to the first upload of what is already in this browser. */
  confirmUpload: () => void
  signOut: () => void
}

interface Store {
  data: Data
  ready: boolean
  /** Set when the saved list could not be read. Nothing is written while it is. */
  error: string
  /** Creates or updates an item and returns its id. */
  save: (draft: Draft) => string
  remove: (id: string) => void
  addMany: (items: Draft[]) => void
  replaceAll: (next: Data) => void
  clear: () => void
  sync: Sync
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(empty)
  const [state, setState] = useState<SyncState>(never)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [expired, setExpired] = useState(false)
  /** The last attempt failed, so the next successful look at the server tries again. */
  const failed = useRef(false)
  const loaded = useRef(false)
  // The refs are what is true now: sync reads them between renders, so no edit is missed.
  const dataRef = useRef(data)
  const syncRef = useRef(state)
  /** Changes on sign out and on a bulk replace, so a round in flight drops its answer. */
  const epoch = useRef(0)
  const inflight = useRef(new Set<string>())
  const timer = useRef<number | undefined>(undefined)

  const commit = useCallback((nextData: Data, nextSync: SyncState = syncRef.current) => {
    if (nextData === dataRef.current && nextSync === syncRef.current) return
    dataRef.current = nextData
    syncRef.current = nextSync
    setData(nextData)
    setState(nextSync)
    if (!loaded.current) return
    // One transaction, so the list and what the server is known to hold never disagree.
    const saved = nextSync === never ? set(KEY, nextData) : setMany([[KEY, nextData], [SYNC_KEY, nextSync]])
    saved.catch(() => {})
  }, [])

  const report = useCallback((e: unknown) => {
    failed.current = true
    const signedOut = e instanceof ApiError && e.status === 401
    setExpired(signedOut)
    setSyncError(signedOut ? EXPIRED : e instanceof Error ? e.message : 'Sync failed. It will try again.')
  }, [])

  const runner = useRef<(() => Promise<void>) | null>(null)
  /** Runs one sync, never two at once. */
  const run = useCallback(() => {
    runner.current ??= serial(async () => {
      if (!loaded.current || !isOn(syncRef.current)) return
      const mine = epoch.current
      const host: Host = {
        read: () => ({ data: dataRef.current, sync: syncRef.current }),
        commit,
        alive: () => epoch.current === mine,
        inflight: inflight.current,
      }
      setBusy(true)
      try {
        const { skipped } = await syncRound(host, api)
        if (!host.alive()) return
        failed.current = false
        setExpired(false)
        setSyncError(skipped.length ? `Not uploaded, because a file is over 4 MB: ${skipped.join(', ')}. Attach a smaller file.` : '')
      } catch (e) {
        if (host.alive()) report(e)
      } finally {
        setBusy(false)
      }
    })
    return runner.current()
  }, [commit, report])

  const schedule = useCallback(() => {
    window.clearTimeout(timer.current)
    if (isOn(syncRef.current)) timer.current = window.setTimeout(run, DELAY)
  }, [run])

  /** Syncs, first turning sync on if this visitor is signed in and never turned it off. */
  const resume = useCallback(async () => {
    if (!loaded.current) return
    if (mayConnect(syncRef.current)) {
      const mine = epoch.current
      if (!(await api.signedIn()) || epoch.current !== mine) return
      commit(dataRef.current, connect(syncRef.current, dataRef.current.items.length))
    }
    await run()
  }, [commit, run])

  /** What the open page does every few seconds. */
  const look = useCallback(async () => {
    if (document.visibilityState !== 'visible' || !loaded.current) return
    if (!isOn(syncRef.current)) return resume()
    const mine = epoch.current
    try {
      const news = await hasNews(api, syncRef.current)
      if (epoch.current === mine && (news || failed.current)) await run()
    } catch (e) {
      // Being offline is normal and the next look will try again. An expired sign-in needs the person.
      if (epoch.current === mine && e instanceof ApiError && e.status === 401) report(e)
    }
  }, [report, resume, run])

  useEffect(() => {
    let stale = false
    Promise.all([get<unknown>(KEY), get<Partial<SyncState>>(SYNC_KEY)])
      .then(([d, s]) => {
        if (stale) return
        const nextData = d ? normalizeData(d) : dataRef.current
        const nextSync = s ? { ...freshState(), ...s } : never
        loaded.current = true
        commit(nextData, nextSync)
        resume()
      })
      .catch(() => setError('Your saved list could not be read, so changes are not being saved. Reload the page to try again.'))
      .finally(() => setReady(true))
    return () => {
      stale = true
    }
  }, [commit, resume])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') resume()
    }
    window.addEventListener('online', resume)
    document.addEventListener('visibilitychange', onVisible)
    const poll = window.setInterval(look, POLL)
    return () => {
      window.clearInterval(poll)
      window.removeEventListener('online', resume)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(timer.current)
    }
  }, [look, resume])

  const save = useCallback(
    (draft: Draft) => {
      const id = draft.id ?? crypto.randomUUID()
      const d = dataRef.current
      if (draft.id && d.items.some((i) => i.id === draft.id)) {
        commit({ ...d, items: d.items.map((i) => (i.id === draft.id ? ({ ...i, ...draft } as Item) : i)) })
      } else {
        const item: Item = { ...draft, id, tag: d.nextTag, createdAt: Date.now() }
        commit({ items: [item, ...d.items], nextTag: d.nextTag + 1 })
      }
      schedule()
      return id
    },
    [commit, schedule],
  )

  const remove = useCallback(
    (id: string) => {
      const d = dataRef.current
      commit({ ...d, items: d.items.filter((i) => i.id !== id) }, recordRemoval(syncRef.current, id, inflight.current))
      schedule()
    },
    [commit, schedule],
  )

  const addMany = useCallback(
    (items: Draft[]) => {
      const d = dataRef.current
      let tag = d.nextTag
      const made = items.map((i) => ({ ...i, id: crypto.randomUUID(), tag: tag++, createdAt: Date.now() }))
      commit({ items: [...made, ...d.items], nextTag: tag })
      schedule()
    },
    [commit, schedule],
  )

  // A bulk replace forgets everything known about the server, so it can never delete anything there.
  const reset = useCallback(
    (next: Data) => {
      const used = syncRef.current !== never
      epoch.current++
      window.clearTimeout(timer.current)
      setSyncError('')
      setExpired(false)
      commit(next, used ? turnedOff(freshState()) : never)
      if (used) api.logout().catch(() => {})
    },
    [commit],
  )
  const replaceAll = useCallback((next: Data) => reset(next), [reset])
  const clear = useCallback(() => reset(empty), [reset])

  const signIn = useCallback(
    async (password?: string) => {
      setSyncError('')
      try {
        if (password !== undefined) await api.login(password)
      } catch (e) {
        setSyncError(e instanceof ApiError && e.status === 401 ? 'That password is not right. Try again.' : (e as Error).message)
        return
      }
      const s = syncRef.current
      // With nothing in the browser there is nothing to ask about before the first upload.
      setExpired(false)
      commit(dataRef.current, { ...s, stopped: false, signedOut: false, signedInOnce: s.signedInOnce || !dataRef.current.items.length })
      run()
    },
    [commit, run],
  )

  const confirmUpload = useCallback(() => {
    commit(dataRef.current, { ...syncRef.current, signedInOnce: true, signedOut: false, stopped: false })
    run()
  }, [commit, run])

  const signOut = useCallback(() => {
    epoch.current++
    window.clearTimeout(timer.current)
    setSyncError('')
    setExpired(false)
    commit(dataRef.current, turnedOff(syncRef.current))
    api.logout().catch(() => {})
  }, [commit])

  const sync = useMemo<Sync>(
    () => ({ state, busy, error: syncError, expired, signIn, confirmUpload, signOut }),
    [state, busy, syncError, expired, signIn, confirmUpload, signOut],
  )
  const value = useMemo(
    () => ({ data, ready, error, save, remove, addMany, replaceAll, clear, sync }),
    [data, ready, error, save, remove, addMany, replaceAll, clear, sync],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore must be used inside StoreProvider')
  return c
}
