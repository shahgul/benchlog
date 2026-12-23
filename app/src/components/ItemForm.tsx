import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { isArtKey } from '../art/stickers'
import { KINDS } from '../kinds'
import { USES, type Attachment, type Draft, type Item, type Use } from '../types'
import { Hung, Tag } from './Sticker'

const MAX_BYTES = 4 * 1024 * 1024

/** Today in local time, as yyyy-mm-dd. */
const today = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export const blankDraft = (): Draft => ({
  name: '',
  spec: '',
  art: 'laptop',
  use: 'use',
  category: KINDS.laptop.category,
  brand: '',
  model: '',
  serial: '',
  quantity: 1,
  purchaseDate: today(),
  price: null,
  store: '',
  warrantyMonths: 0,
  location: '',
  notes: '',
  attachments: [],
})

const readFile = (f: File) =>
  new Promise<Attachment>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve({ id: crypto.randomUUID(), name: f.name, type: f.type, data: String(r.result) })
    r.onerror = () => reject(new Error(`${f.name} could not be read. Try choosing it again.`))
    r.readAsDataURL(f)
  })

/** What to say when a field with this name is missing or wrong. */
const PROBLEMS: Record<string, string> = {
  name: 'Give the item a name so you can find it later.',
  spec: 'Add the main spec, such as 4 TB NVMe. It goes on the tag.',
  quantity: 'Quantity must be a whole number, 1 or more.',
  purchaseDate: 'Enter the full purchase date, or leave it empty.',
  price: 'Price must be a number, 0 or more.',
  warrantyMonths: 'Warranty must be a whole number of months, or 0 for none.',
}

interface Props {
  initial?: Item
  seed?: Draft
  title: string
  onSave: (d: Draft, again: boolean) => void
  onCancel: () => void
  allowAgain?: boolean
}

export function ItemForm({ initial, seed, title, onSave, onCancel, allowAgain }: Props) {
  const [d, setD] = useState<Draft>(() => (initial ? { ...initial } : (seed ?? blankDraft())))
  const [error, setError] = useState<{ field: string; message: string } | null>(null)
  const [reading, setReading] = useState(false)
  const [startOpen] = useState(() => Boolean(seed?.brand || seed?.store))
  const more = useRef<HTMLDetailsElement>(null)
  const up = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }))
    setError((e) => (e?.field === k ? null : e))
  }
  const flag = (field: string) => (error?.field === field ? { 'aria-invalid': true, 'aria-describedby': 'form-error' } : {})

  function pickKind(art: string) {
    if (!isArtKey(art)) return
    // going back to the saved kind also brings back the saved category
    const category = initial && art === initial.art ? initial.category : KINDS[art].category
    setD((p) => ({ ...p, art, category }))
  }

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    const tooBig = files.find((f) => f.size > MAX_BYTES)
    if (tooBig) {
      setError({ field: 'attachments', message: `${tooBig.name} is over 4 MB. Choose a smaller file or compress it first.` })
      return
    }
    setError(null)
    setReading(true)
    try {
      const added = await Promise.all(files.map(readFile))
      setD((p) => ({ ...p, attachments: [...p.attachments, ...added] }))
    } catch (err) {
      setError({ field: 'attachments', message: err instanceof Error ? err.message : 'That file could not be read.' })
    } finally {
      setReading(false)
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // checked here, not by the browser, so a field inside the closed details can be shown
    const bad = Array.from(e.currentTarget.elements).find(
      (el): el is HTMLInputElement =>
        el instanceof HTMLInputElement && el.name in PROBLEMS && (!el.validity.valid || (el.required && !el.value.trim())),
    )
    if (bad) {
      setError({ field: bad.name, message: PROBLEMS[bad.name] })
      if (more.current?.contains(bad)) more.current.open = true
      bad.scrollIntoView({ block: 'center' })
      bad.focus({ preventScroll: true })
      return
    }
    const again = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'again'
    onSave({ ...d, name: d.name.trim(), spec: d.spec.trim(), quantity: Math.max(1, d.quantity || 1) }, again)
  }

  const preview = { name: d.name.trim() || 'Name', spec: d.spec.trim() || (initial ? '' : 'Main spec') }

  return (
    <>
      <h1 tabIndex={-1}>{title}</h1>
      <div className="adder">
        <form className="addf" onSubmit={submit} noValidate>
          <label className="field">
            What is it
            <select value={d.art} onChange={(e) => pickKind(e.target.value)}>
              {Object.entries(KINDS).map(([art, k]) => (
                <option key={art} value={art}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Name
            <input name="name" required autoFocus={Boolean(seed)} autoComplete="off" value={d.name} onChange={(e) => up('name', e.target.value)} placeholder="USB-C to HDMI cable" {...flag('name')} />
          </label>
          <label className="field">
            Main spec
            <input name="spec" required={!initial} autoComplete="off" value={d.spec} onChange={(e) => up('spec', e.target.value)} placeholder="4 TB NVMe" {...flag('spec')} />
          </label>
          <label className="field">
            Where it is
            <input autoComplete="off" value={d.location} onChange={(e) => up('location', e.target.value)} placeholder="Parts drawer 1" />
          </label>
          <label className="field">
            How you use it
            <select value={d.use} onChange={(e) => up('use', e.target.value as Use)}>
              {USES.map(([u, label]) => (
                <option key={u} value={u}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <details ref={more} open={startOpen}>
            <summary>More details</summary>
            <div className="more">
              <label className="field">
                Brand
                <input value={d.brand} onChange={(e) => up('brand', e.target.value)} />
              </label>
              <label className="field">
                Model
                <input value={d.model} onChange={(e) => up('model', e.target.value)} />
              </label>
              <label className="field">
                Serial
                <input autoComplete="off" value={d.serial} onChange={(e) => up('serial', e.target.value)} />
              </label>
              <label className="field">
                Quantity
                <input name="quantity" type="number" min={1} step={1} inputMode="numeric" value={d.quantity || ''} onChange={(e) => up('quantity', Number(e.target.value))} {...flag('quantity')} />
              </label>
              <label className="field">
                Bought on
                <input name="purchaseDate" type="date" value={d.purchaseDate} onChange={(e) => up('purchaseDate', e.target.value)} {...flag('purchaseDate')} />
              </label>
              <label className="field">
                Price in ₹
                <input name="price" type="number" min={0} step="any" inputMode="decimal" value={d.price ?? ''} onChange={(e) => up('price', e.target.value === '' ? null : Number(e.target.value))} {...flag('price')} />
              </label>
              <label className="field">
                Store
                <input value={d.store} onChange={(e) => up('store', e.target.value)} />
              </label>
              <label className="field">
                Warranty in months
                <input name="warrantyMonths" type="number" min={0} step={1} inputMode="numeric" placeholder="0" value={d.warrantyMonths || ''} onChange={(e) => up('warrantyMonths', Number(e.target.value))} {...flag('warrantyMonths')} />
              </label>
              <label className="field">
                Notes
                <textarea rows={3} value={d.notes} onChange={(e) => up('notes', e.target.value)} />
              </label>
              <label className="field">
                Photos and invoice
                <input type="file" accept="image/*,application/pdf" multiple onChange={onFiles} {...flag('attachments')} />
              </label>
              {d.attachments.length > 0 && (
                <ul className="attached">
                  {d.attachments.map((a) => (
                    <li key={a.id}>
                      <span>{a.name}</span>
                      <button type="button" className="btn" aria-label={`Remove ${a.name}`} onClick={() => up('attachments', d.attachments.filter((x) => x.id !== a.id))}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>

          {error && (
            <p className="error" role="alert" id="form-error">
              {error.message}
            </p>
          )}

          {/* the first submit button is the one Enter presses */}
          <button type="submit" value="save" className="btn primary go" disabled={reading}>
            {initial ? 'Save item' : 'Hang it on the board'}
          </button>
          {allowAgain && (
            <button type="submit" value="again" className="btn" disabled={reading}>
              Save and add another
            </button>
          )}
          <button type="button" className="btn cancel" onClick={onCancel}>
            Cancel
          </button>
        </form>

        <div className={`peg holes b-${KINDS[d.art].group}`} role="group" aria-label="Preview on the board">
          <Hung art={d.art} />
          <Tag item={preview} />
        </div>
      </div>
    </>
  )
}
