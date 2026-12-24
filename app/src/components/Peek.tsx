import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { drawing, kindKey } from '../art/drawing'
import { day } from '../format'
import { holding } from '../holding'
import { KINDS } from '../kinds'
import type { Item } from '../types'
import { warrantyOf } from '../warranty'
import { Sticker } from './Sticker'

const today = () => new Date().toLocaleDateString('en-CA') // yyyy-mm-dd in local time

/** A quick look at one thing, taken off its hook without leaving the board. */
export function Peek({ item, onClose, onSave, onStep }: { item: Item; onClose: () => void; onSave: (item: Item) => void; onStep: (by: -1 | 1) => void }) {
  const card = useRef<HTMLDialogElement>(null)
  const [lending, setLending] = useState(false)
  const [name, setName] = useState('')
  useEffect(() => {
    card.current?.showModal()
  }, [])

  const warranty = warrantyOf(item)
  const facts = [
    ['Status', holding(item)],
    ['Where', item.location],
    ['Bought', day(item.purchaseDate)],
    ['Warranty', warranty.end ? `${warranty.status === 'expired' ? 'Ended' : 'Until'} ${day(warranty.end)}` : item.noWarranty ? 'None' : ''],
  ].filter(([, v]) => v)

  return (
    <dialog ref={card} className={`sheet peek b-${KINDS[kindKey(item)].group}`} aria-labelledby="peek-name" onClose={onClose} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div>
        <div className="peek-art holes">
          <Sticker art={drawing(item)} />
        </div>
        <header>
          <div>
            <h2 id="peek-name">{item.name}</h2>
            {item.spec && <p>{item.spec}</p>}
          </div>
          <button type="button" className="btn" onClick={() => card.current?.close()}>
            Close
          </button>
        </header>
        {facts.length > 0 && (
          <dl>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="num">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {lending ? (
          <form
            className="lend"
            onSubmit={(e) => {
              e.preventDefault()
              onSave({ ...item, status: 'lent', person: name.trim(), statusDate: today() })
              card.current?.close()
            }}
          >
            <label>
              Who has it?
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button type="submit" className="btn primary">
              Lend it
            </button>
          </form>
        ) : (
          <div className="actions">
            <Link className="btn primary" to={`/items/${item.id}`} viewTransition>
              Open
            </Link>
            <Link className="btn" to={`/items/${item.id}/edit`} viewTransition>
              Edit
            </Link>
            {item.status === 'lent' ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onSave({ ...item, status: 'owned', person: '', statusDate: '' })
                  card.current?.close()
                }}
              >
                Got it back
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => setLending(true)}>
                Lend it
              </button>
            )}
          </div>
        )}
        <div className="actions step">
          <button type="button" className="btn" onClick={() => onStep(-1)}>
            <span aria-hidden="true">←</span> Move earlier
          </button>
          <button type="button" className="btn" onClick={() => onStep(1)}>
            Move later <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </dialog>
  )
}
