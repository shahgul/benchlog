import { useEffect, useState, type FormEvent } from 'react'
import { download } from '../format'
import { useStore } from '../store'
import type { Data } from '../types'
import { createApi } from './api'
import { hashes, hashItems } from './blobs'
import { isOn, planOps } from './merge'

const api = createApi()

export default function SyncPanel() {
  const { data, sync } = useStore()
  const { state, busy, error, expired } = sync
  const on = isOn(state)
  const confirming = !state.signedOut && !state.signedInOnce
  const [server, setServer] = useState<'checking' | 'password' | 'proxy' | 'none'>('checking')
  const [attempt, setAttempt] = useState(0)
  const [password, setPassword] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  /** The list as it was last downloaded here: a changed list needs a new backup. */
  const [downloaded, setDownloaded] = useState<Data | null>(null)
  const [pending, setPending] = useState<number | null>(null)

  useEffect(() => {
    let stale = false
    api.health().then((found) => {
      if (!stale) setServer(found)
    })
    return () => {
      stale = true
    }
  }, [attempt, on, expired])

  useEffect(() => {
    let stale = false
    if (on) {
      hashItems(data.items)
        .then(() => {
          if (!stale) setPending(planOps(data, state, hashes).length)
        })
        .catch(() => {
          if (!stale) setPending(null)
        })
    }
    return () => {
      stale = true
    }
  }, [on, data, state])

  function submit(e: FormEvent) {
    e.preventDefault()
    setSigningIn(true)
    sync.signIn(password).finally(() => {
      setPassword('')
      setSigningIn(false)
    })
  }

  const signOut = (
    <button type="button" className="btn" onClick={sync.signOut}>
      {server === 'proxy' ? 'Turn off sync' : 'Sign out'}
    </button>
  )
  const passwordForm = (
    <form onSubmit={submit}>
      <label className="field note">
        Password
        <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <div className="actions">
        <button type="submit" className="btn primary" disabled={signingIn}>
          Sign in
        </button>
      </div>
    </form>
  )
  const count = `${data.items.length} ${data.items.length === 1 ? 'item' : 'items'}`

  return (
    <section className="panel sync b-power">
      <h2>Sync</h2>
      <div>
        {on ? (
          <>
            <p role="status">{busy ? 'Syncing…' : state.lastSynced ? `Sync is automatic. Last synced ${new Date(state.lastSynced).toLocaleString('en-IN')}.` : 'Not synced yet.'}</p>
            {pending !== null && <p>{pending ? `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to be sent.` : 'No changes waiting to be sent.'}</p>}
          </>
        ) : confirming ? (
          <p>
            You are signed in. This browser already has {count}. Download a backup first, then upload them to your server. Nothing is sent until you do.
          </p>
        ) : server === 'checking' ? (
          <p>Looking for a server…</p>
        ) : server === 'none' ? (
          <p>Sync is not available here. Your list is saved in this browser; use the backup below to keep a copy.</p>
        ) : (
          <p>{server === 'proxy' ? 'Turn on sync' : 'Sign in'} to copy your board to your server and share it between browsers. Turning it off keeps the list here.</p>
        )}

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {on ? (
          <>
            {expired && server === 'password' && passwordForm}
            <div className="actions">
              {expired && server !== 'password' && (
                <button type="button" className="btn primary" onClick={() => location.reload()}>
                  Reload to sign in
                </button>
              )}
              {signOut}
            </div>
          </>
        ) : confirming ? (
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                download('benchlog-backup.json', JSON.stringify(data), 'application/json')
                setDownloaded(data)
              }}
            >
              Download backup (JSON)
            </button>
            <button type="button" className="btn primary" disabled={downloaded !== data} onClick={sync.confirmUpload}>
              Upload {count}
            </button>
            {signOut}
          </div>
        ) : server === 'proxy' ? (
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => sync.signIn()}>
              Turn on sync
            </button>
          </div>
        ) : server === 'password' ? (
          passwordForm
        ) : (
          server === 'none' && (
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setServer('checking')
                  setAttempt((n) => n + 1)
                }}
              >
                Check again
              </button>
            </div>
          )
        )}
      </div>
    </section>
  )
}
