import { drawing, guessArt, kindKey } from '../art/drawing'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { isArtKey } from '../art/stickers'
import { KINDS } from '../kinds'
import { STATUSES, USES, type Attachment, type Draft, type Item, type Status, type Use } from '../types'
import { Hung, Tag } from './Sticker'
import ClickSpark from './bits/ClickSpark'
import { KindPicker } from './KindPicker'
import { people } from '../holding'
import { useStore } from '../store'
import { DateField } from './ui/DateField'
import { Select } from './ui/Select'
import { Stepper } from './ui/Stepper'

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
  noWarranty: false,
  pos: 0,
  location: '',
  status: 'owned',
  person: '',
  statusDate: '',
  salePrice: null,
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
  price: 'Price must be a number, 0 or more.',
  salePrice: 'The sale price must be a number, 0 or more.',
  warrantyMonths: 'Warranty must be a whole number of months, or 0 for none.',
}

/** yyyy-mm-dd, so many days back, in local time. */
const daysAgo = (n: number) => {
  const d = new Date(Date.now() - n * 86_400_000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

/** A row of one-tap answers. */
function Chips({ label, value, options, onPick }: { label: string; value: string; options: [string, string][]; onPick: (value: string) => void }) {
  return (
    <div className="chip-row" role="group" aria-label={label}>
      <span>{label}</span>
      {options.map(([v, text]) => (
        <button key={text} type="button" aria-pressed={value === v} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  )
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
  const holders = people(useStore().data.items)
  // once a drawing is chosen by hand, typing leaves it alone
  const [chosen, setChosen] = useState(Boolean(initial || seed))
  const up = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }))
    setError((e) => (e?.field === k ? null : e))
  }
  const flag = (field: string) => (error?.field === field ? { 'aria-invalid': true, 'aria-describedby': 'form-error' } : {})

  function pickKind(art: string) {
    if (!isArtKey(art)) return
    setChosen(true)
    // going back to the saved kind also brings back the saved category
    const category = initial && art === initial.art ? initial.category : KINDS[art].category
    setD((p) => ({ ...p, art, category }))
  }

  function typeName(name: string) {
    up('name', name)
    const art = !chosen && guessArt(name)
    if (art) setD((p) => ({ ...p, art, category: KINDS[art].category }))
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
    // what no longer applies to the chosen status is not kept
    const person = d.status === 'lost' || d.status === 'binned' ? '' : d.person.trim()
    const statusDate = d.status === 'owned' ? '' : d.statusDate
    const salePrice = d.status === 'sold' ? d.salePrice : null
    onSave({ ...d, name: d.name.trim(), spec: d.spec.trim(), quantity: Math.max(1, d.quantity || 1), person, statusDate, salePrice }, again)
  }

  const ownership = (
    <>
          <div className="field">
            <span id="f-status">Status</span>
            <Select labelledBy="f-status" value={d.status} onChange={(v) => up('status', v as Status)} options={STATUSES.map(([value, label]) => ({ value, label }))} />
          </div>
          {d.status !== 'lost' && d.status !== 'binned' && (
            <label className="field">
              {d.status === 'owned' || d.status === 'lent' ? 'Who has it' : 'Who it went to'}
              <input autoComplete="off" value={d.person} onChange={(e) => up('person', e.target.value)} placeholder={d.status === 'owned' ? 'Leave empty if you do' : 'Name'} />
            </label>
          )}
          {d.status !== 'owned' && (
            <div className="field">
              <span id="f-since">On what date</span>
              <DateField labelledBy="f-since" value={d.statusDate} onChange={(v) => up('statusDate', v)} />
            </div>
          )}
          {d.status === 'sold' && (
            <label className="field">
              Sold for, in ₹
              <input name="salePrice" type="number" min={0} step="any" inputMode="decimal" value={d.salePrice ?? ''} onChange={(e) => up('salePrice', e.target.value === '' ? null : Number(e.target.value))} {...flag('salePrice')} />
            </label>
          )}
          <div className="field">
            <span id="f-use">How you use it</span>
            <Select labelledBy="f-use" value={d.use} onChange={(v) => up('use', v as Use)} options={USES.map(([value, label]) => ({ value, label }))} />
          </div>
    </>
  )

  const preview = { name: d.name.trim() || 'Name', spec: d.spec.trim() || (initial ? '' : 'Main spec') }

  return (
    <>
      <h1 tabIndex={-1}>{title}</h1>
      <div className="adder">
        <form className="addf" onSubmit={submit} noValidate>
          <label className={`field${initial ? '' : ' big'}`}>
            {initial ? 'Name' : 'What did you buy?'}
            <input name="name" required autoFocus={!initial} autoComplete="off" value={d.name} onChange={(e) => typeName(e.target.value)} placeholder="Dyson hair straightener" {...flag('name')} />
          </label>
          <KindPicker value={d.art} onPick={pickKind} />
          <label className="field">
            Main spec
            <input name="spec" required={!initial} autoComplete="off" value={d.spec} onChange={(e) => up('spec', e.target.value)} placeholder="4 TB NVMe" {...flag('spec')} />
          </label>
          <label className="field">
            Where it is
            <input autoComplete="off" value={d.location} onChange={(e) => up('location', e.target.value)} placeholder="Parts drawer 1" />
          </label>
          {initial ? (
            ownership
          ) : (
            <ClickSpark sparkColor="#efc863" className="chips">
              <Chips label="Bought" value={d.purchaseDate} onPick={(v) => up('purchaseDate', v)} options={[[daysAgo(0), 'Today'], [daysAgo(1), 'Yesterday'], ['', 'Not sure']]} />
              <Chips label="Warranty" value={String(d.noWarranty ? -1 : d.warrantyMonths)} onPick={(v) => setD((p) => ({ ...p, noWarranty: v === '-1', warrantyMonths: Math.max(0, Number(v)) }))} options={[['-1', 'None'], ['12', '1 year'], ['24', '2 years'], ['60', '5 years']]} />
              <Chips label="For" value={d.person} onPick={(v) => up('person', v)} options={[['', 'Me'], ...[...new Set(['Wife', ...holders])].map((n): [string, string] => [n, n])]} />
              <label className="chip-file">
                {reading ? 'Reading the file' : d.attachments.length ? `${d.attachments.length} attached` : 'Add invoice or photo'}
                <input type="file" accept="image/*,application/pdf" multiple onChange={onFiles} />
              </label>
            </ClickSpark>
          )}

          <details ref={more} open={startOpen}>
            <summary>More details</summary>
            <div className="more">
              {!initial && ownership}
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
                <Stepper name="quantity" what="quantity" min={1} value={d.quantity} onChange={(v) => up('quantity', v)} {...flag('quantity')} />
              </label>
              <div className="field">
                <span id="f-date">Bought on</span>
                <DateField labelledBy="f-date" value={d.purchaseDate} onChange={(v) => up('purchaseDate', v)} />
              </div>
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
                <Stepper name="warrantyMonths" what="months of warranty" min={0} placeholder="0" value={d.warrantyMonths} onChange={(v) => setD((p) => ({ ...p, warrantyMonths: v, noWarranty: false }))} {...flag('warrantyMonths')} />
              </label>
              <label className="field wide">
                Notes
                <textarea rows={3} value={d.notes} onChange={(e) => up('notes', e.target.value)} />
              </label>
              <label className="field wide">
                Photos and invoice
                <span className="drop">
                  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 15V4M7 9l5-5 5 5M4 15v5h16v-5" />
                  </svg>
                  <span>{reading ? 'Reading the files' : 'Choose files, or drop them here'}</span>
                  <input type="file" accept="image/*,application/pdf" multiple onChange={onFiles} {...flag('attachments')} />
                </span>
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

          <div className="go-row">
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
          </div>
        </form>

        <div className={`peg holes b-${KINDS[kindKey(d)].group}`} role="group" aria-label="Preview on the board">
          <Hung art={drawing(d)} />
          <Tag item={preview} />
        </div>
      </div>
    </>
  )
}
