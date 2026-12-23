import { useRef, useState } from 'react'
import { useStore } from '../store'
import { normalizeData } from '../item'
import { download, toCsv } from '../format'
import { sampleItems } from '../sample'
import { usePageTitle } from '../hooks'
import SyncPanel from '../sync/SyncPanel'
import { isOn } from '../sync/merge'

export default function Backup() {
  usePageTitle('Sync and backup')
  const { data, ready, replaceAll, addMany, clear, sync } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [bad, setBad] = useState(false)
  const [erasing, setErasing] = useState(false)

  if (!ready) return null
  const items = data.items
  const files = items.reduce((n, i) => n + i.attachments.length, 0)
  const bytes = items.reduce((n, i) => n + i.attachments.reduce((m, a) => m + a.data.length * 0.75, 0), 0)
  const count = `${items.length} ${items.length === 1 ? 'item' : 'items'}`

  function say(text: string, isBad = false) {
    setBad(isBad)
    setMsg(text)
  }

  function importJson(file: File) {
    file.text().then((t) => {
      try {
        const parsed = normalizeData(JSON.parse(t))
        const wasSynced = isOn(sync.state)
        replaceAll(parsed)
        say(`Imported ${parsed.items.length} items. Your previous list was replaced.${wasSynced ? ' Sync is now off here; sign in again to turn it on.' : ''}`)
      } catch {
        say('That file isn’t a Benchlog backup. Choose a .json file you exported from this page.', true)
      }
    })
  }

  return (
    <>
      <h1>Sync and backup</h1>
      <p className="lead">
        This browser holds {count}, {files} {files === 1 ? 'file' : 'files'} attached, about {(bytes / 1_048_576).toFixed(1)} MB.{' '}
        {isOn(sync.state)
          ? 'Sync also copies it to your server. An exported backup is still worth keeping.'
          : 'Without sync this is the only copy: clearing site data loses it, so export a backup now and then.'}
      </p>

      <div aria-live="polite">{msg && !bad && <p className="said-box">{msg}</p>}</div>
      {msg && bad && (
        <p className="error" role="alert">
          {msg}
        </p>
      )}

      <div className="panels">
        <SyncPanel />

        <section className="panel b-screens">
          <h2>Export</h2>
          <div>
            <p>The JSON backup includes photos and invoices and can be imported back here. The CSV opens in a spreadsheet and leaves attachments out.</p>
            <div className="actions">
              <button type="button" className="btn primary" disabled={!items.length} onClick={() => download('benchlog-backup.json', JSON.stringify(data), 'application/json')}>
                Download backup (JSON)
              </button>
              <button type="button" className="btn" disabled={!items.length} onClick={() => download('benchlog.csv', toCsv(items), 'text/csv')}>
                Download spreadsheet (CSV)
              </button>
            </div>
          </div>
        </section>

        <section className="panel b-parts">
          <h2>Import</h2>
          <div>
            <p>Restore a JSON backup. This replaces the list in this browser and turns sync off here. Nothing is deleted from a server. If you sign in again, the imported items are uploaded and can overwrite newer copies there.</p>
            <div className="actions">
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                Choose backup file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) importJson(file)
                  e.target.value = '' // so the same file can be chosen again
                }}
              />
            </div>
          </div>
        </section>

        <section className="panel b-computers">
          <h2>Examples</h2>
          <div>
            <p>Hang seven sample items to see how the board looks. Delete them one by one afterwards. With sync on, that also removes them from the server; erasing everything does not.</p>
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  addMany(sampleItems())
                  say('Seven examples are on the board.')
                }}
              >
                Add seven examples
              </button>
            </div>
          </div>
        </section>

        <section className="panel b-cameras">
          <h2>Erase everything</h2>
          <div>
            <p>Deletes every item and attachment from this browser and turns sync off here. Nothing is deleted from a server: signing in again brings synced items back. Export a backup first if you might want the rest.</p>
            <div className="actions">
              {erasing ? (
                <>
                  <button type="button" className="btn" autoFocus onClick={() => setErasing(false)}>
                    Keep my items
                  </button>
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => {
                      const wasSynced = isOn(sync.state)
                      clear()
                      setErasing(false)
                      say(wasSynced ? 'Everything was erased from this browser. Sync is now off here.' : 'Everything was erased.')
                    }}
                  >
                    Erase {count}
                  </button>
                </>
              ) : (
                <button type="button" className="btn" disabled={!items.length} onClick={() => setErasing(true)}>
                  Erase everything
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
