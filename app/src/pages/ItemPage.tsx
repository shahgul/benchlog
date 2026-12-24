import { drawing, kindKey } from '../art/drawing'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { artSize } from '../art/stickers'
import ClickSpark, { type ClickSparkHandle } from '../components/bits/ClickSpark'
import { ItemRow } from '../components/ItemRow'
import { Hung } from '../components/Sticker'
import { day, money } from '../format'
import { holding } from '../holding'
import { usePageTitle } from '../hooks'
import { KINDS } from '../kinds'
import { useStore } from '../store'
import { USES, type Attachment, type Item } from '../types'
import { warrantyOf } from '../warranty'

function warrantyText(item: Item): string {
  if (!item.warrantyMonths) return ''
  const w = warrantyOf(item)
  if (!w.end) return `${item.warrantyMonths} months`
  return `${w.status === 'expired' ? 'Ended' : 'Until'} ${day(w.end)}`
}

const sameStore = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export default function ItemPage() {
  const { id } = useParams()
  const { data, ready } = useStore()
  const item = data.items.find((i) => i.id === id)
  usePageTitle(item?.name ?? 'Item')

  if (!ready) return null
  if (!item) {
    return (
      <>
        <h1 tabIndex={-1}>That item isn’t here.</h1>
        <p className="lead">It may have been deleted, or the link is from another browser.</p>
        <div className="actions">
          <Link to="/" className="btn primary" viewTransition>
            Back to the board
          </Link>
        </div>
      </>
    )
  }
  // keyed so that the delete question and the open photo never carry over to another item
  return <Details key={item.id} item={item} />
}

function Details({ item }: { item: Item }) {
  const { data, remove } = useStore()
  const navigate = useNavigate()
  const fresh = Boolean((useLocation().state as { fresh?: boolean } | null)?.fresh)
  const [confirming, setConfirming] = useState(false)
  const [zoom, setZoom] = useState<Attachment | null>(null)
  const dlg = useRef<HTMLDialogElement>(null)
  const asked = useRef(false)
  const spark = useRef<ClickSparkHandle>(null)
  useEffect(() => {
    if (fresh) spark.current?.spark()
  }, [fresh])

  const kind = KINDS[kindKey(item)]
  // "SSD" and "UPS" keep their capitals inside a sentence
  const noun = item.art === 'box' ? 'item' : /^.[A-Z]/.test(kind.label) ? kind.label : kind.label.toLowerCase()
  const images = item.attachments.filter((a) => a.type.startsWith('image/'))
  const docs = item.attachments.filter((a) => !a.type.startsWith('image/'))
  const together =
    item.purchaseDate && item.store.trim()
      ? data.items.filter((i) => i.id !== item.id && i.purchaseDate === item.purchaseDate && sameStore(i.store, item.store))
      : []
  const facts = [
    ['Specs', item.spec],
    ['Where', item.location],
    ['Status', holding(item)],
    [item.status === 'owned' ? '' : 'On', item.status === 'owned' ? '' : day(item.statusDate)],
    ['Sold for', item.status === 'sold' ? money(item.salePrice) : ''],
    ['Use', USES.find(([u]) => u === item.use)?.[1] ?? ''],
    ['Bought', day(item.purchaseDate)],
    ['Price', money(item.price)],
    ['Store', item.store],
    ['Warranty', warrantyText(item)],
    ['Brand', item.brand],
    ['Model', item.model],
    ['Serial', item.serial],
    ['Quantity', item.quantity > 1 ? String(item.quantity) : ''],
  ].filter(([, v]) => v)

  const open = (a: Attachment) => {
    setZoom(a)
    dlg.current?.showModal()
  }

  return (
    <article>
      <Link className="back" to="/" viewTransition>
        <span aria-hidden="true">←</span> Back to the board
      </Link>
      <div className={`item b-${kind.group}`}>
        <div className="hero holes" style={{ '--w': artSize(drawing(item))[0] } as CSSProperties}>
          <ClickSpark ref={spark} className="spark" style={{ height: 'auto' }} sparkColor={['#29233a', '#fffdf8', '#c8452a']} sparkCount={16} sparkRadius={130} sparkSize={20} sparkWidth={4} duration={800}>
            <Hung art={drawing(item)} id={item.id} />
          </ClickSpark>
        </div>
        <div className="about">
          <p>{kind.label}</p>
          <h1 tabIndex={-1}>{item.name}</h1>
          {fresh && (
            <p className="lead" role="status">
              Hung on the board.
            </p>
          )}
          <dl className="facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="num">{v}</dd>
              </div>
            ))}
          </dl>
          {item.notes && (
            <div className="notes">
              <h2>Notes</h2>
              <p>{item.notes}</p>
            </div>
          )}

          {item.attachments.length === 0 ? (
            <Link className="inv" to={`/items/${item.id}/edit`} viewTransition>
              <svg viewBox="0 0 44 54" aria-hidden="true">
                <path d="M4 3h36v47l-6-5-6 5-6-5-6 5-6-5-6 5z" />
                <path d="M12 15h20M12 24h20M12 33h11" />
              </svg>
              <span>
                <b>No invoice yet</b>
                <br />
                The bill for this {noun} will show here.
              </span>
            </Link>
          ) : (
            <section className="papers" aria-labelledby="papers">
              <h2 id="papers">Photos and papers</h2>
              {images.length > 0 && (
                <ul className="gallery">
                  {images.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => open(a)} aria-label={`View ${a.name}`}>
                        <img src={a.data} alt="" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {docs.length > 0 && (
                <ul>
                  {docs.map((a) => (
                    <li key={a.id}>
                      <a className="doc" href={a.data} download={a.name}>
                        {a.name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="actions">
            {confirming ? (
              <>
                <p className="ask-delete">Delete {item.name}? This can’t be undone.</p>
                <button type="button" className="btn" autoFocus onClick={() => setConfirming(false)}>
                  Keep it
                </button>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    remove(item.id)
                    navigate('/', { replace: true, viewTransition: true })
                  }}
                >
                  Delete item
                </button>
              </>
            ) : (
              <>
                <Link to={`/items/${item.id}/edit`} className="btn primary" viewTransition>
                  Edit
                </Link>
                <button
                  type="button"
                  className="btn"
                  // after "Keep it", focus returns here
                  ref={(el) => {
                    if (el && asked.current) {
                      asked.current = false
                      el.focus()
                    }
                  }}
                  onClick={() => {
                    asked.current = true
                    setConfirming(true)
                  }}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {together.length > 0 && (
        <section className="sec">
          <h2>Goes with</h2>
          <p>
            Bought the same day from {item.store.trim()}
          </p>
          <ul className="rows">
            {together.map((i) => (
              <ItemRow
                key={i.id}
                item={i}
                end={
                  i.price != null && (
                    <span className="paid num">
                      <strong>{money(i.price)}</strong>
                    </span>
                  )
                }
              >
                {[i.spec, i.location].filter(Boolean).join(' · ')}
              </ItemRow>
            ))}
          </ul>
        </section>
      )}

      <dialog ref={dlg} className="lightbox" aria-label={zoom?.name ?? 'Photo'} onClick={() => dlg.current?.close()}>
        {zoom && <img src={zoom.data} alt={zoom.name} />}
        <button type="button" className="btn">
          Close
        </button>
      </dialog>
    </article>
  )
}
