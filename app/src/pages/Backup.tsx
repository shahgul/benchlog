import { useRef, useState } from 'react'
import { useStore } from '../store'
import { normalizeData } from '../item'
import { download, toCsv } from '../format'
import { sampleItems } from '../sample'
import { usePageTitle } from '../hooks'

export default function Backup() {
  usePageTitle('Backup')
  const { data, ready, replaceAll, addMany, clear } = useStore()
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
        replaceAll(parsed)
        say(`Imported ${parsed.items.length} items. Your previous list was replaced.`)
      } catch {
        say('That file isn’t a Benchlog backup. Choose a .json file you exported from this page.', true)
      }
    })
  }

  return (
    <>
      <h1>Backup</h1>
      <p className="lead">
        Your board lives in this browser: {count}, {files} {files === 1 ? 'file' : 'files'} attached, about {(bytes / 1_048_576).toFixed(1)} MB. Clearing site data or switching browsers loses it, so export a copy now and then.
      </p>

      <div aria-live="polite">{msg && !bad && <p className="said-box">{msg}</p>}</div>
      {msg && bad && (
        <p className="error" role="alert">
          {msg}
        </p>
      )}

      <div className="panels">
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
            <p>Restore a JSON backup. This replaces everything currently in Benchlog.</p>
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
            <p>Hang seven sample items to see how the board looks. Delete them one by one afterwards, or erase everything.</p>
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
            <p>Deletes every item and attachment from this browser. Export a backup first if you might want them back.</p>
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
                      clear()
                      setErasing(false)
                      say('Everything was erased.')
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
