import { drawing, kindKey } from '../art/drawing'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { ItemRow } from '../components/ItemRow'
import { Hung, Tag } from '../components/Sticker'
import { day, money } from '../format'
import { usePageTitle } from '../hooks'
import { KINDS } from '../kinds'
import { answer, boughtOn, type Answer } from '../search'
import { useStore } from '../store'
import type { Item } from '../types'
import { warrantyOf } from '../warranty'

const EXAMPLES = ['Where is the charger?', 'What is for the new build?', 'What did I buy recently?']

const monthOf = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })

function coverText(i: Item, today: Date) {
  const w = warrantyOf(i, today)
  if (w.end) return `${w.status === 'expired' ? 'Expired' : 'Covered to'} ${day(w.end)}`
  return i.warrantyMonths ? 'Warranty end date unknown' : 'No warranty recorded'
}

function Rows({ items, view, today }: { items: Item[]; view: 'paid' | 'cover'; today: Date }) {
  return (
    <ul className="rows">
      {items.map((i) => (
        <ItemRow
          key={i.id}
          item={i}
          end={
            view === 'paid' && (
              <span className="paid num">
                <strong>{i.price == null ? 'No price' : money(i.price)}</strong>
                {boughtOn(i) ? monthOf(i.purchaseDate) : 'No date'}
              </span>
            )
          }
        >
          {view === 'paid' ? i.spec : coverText(i, today)}
          {(view === 'cover' || i.spec) && <br />}
          {i.location || 'Location not recorded'}
        </ItemRow>
      ))}
    </ul>
  )
}

function Result({ result, today }: { result: Answer; today: Date }) {
  switch (result.kind) {
    case 'suggest':
      return result.recent.length ? (
        <section className="sec">
          <h2>Bought recently</h2>
          <Rows items={result.recent} view="paid" today={today} />
        </section>
      ) : null
    case 'list':
      return (
        <section className="sec">
          <h2>{result.title}</h2>
          {result.note && <p>{result.note}</p>}
          <Rows items={result.items} view={result.view} today={today} />
        </section>
      )
    case 'hint':
      return <p className="lead">{result.text}</p>
    case 'none':
      return (
        <section className="sec">
          <h2>{result.title}</h2>
          {result.text && <p>{result.text}</p>}
        </section>
      )
    case 'one': {
      const { item } = result
      const k = KINDS[kindKey(item)]
      return (
        <>
          <div className={`answer b-${k.group}`}>
            <div className="say">
              <div>
                <p className="num">{result.headline}</p>
                <p>{result.detail}</p>
                {result.missed.length > 0 && <p>Nothing matched “{result.missed.join(' ')}”, so this is the closest thing.</p>}
              </div>
            </div>
            <Link className="holes" to={`/items/${item.id}`} viewTransition aria-label={`Open ${k.label}, ${item.name}`}>
              <Hung art={drawing(item)} id={item.id} />
              <Tag item={item} />
            </Link>
          </div>
          {result.also.length > 0 && (
            <section className="sec">
              <h2>Also matches</h2>
              <Rows items={result.also} view="paid" today={today} />
            </section>
          )}
        </>
      )
    }
  }
}

export default function Ask() {
  usePageTitle('Ask')
  const { data, ready } = useStore()
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(() => params.get('q') ?? '')
  const { key } = useLocation()
  const arrived = useNavigationType()
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [today] = useState(() => new Date())

  // Typing replaces the URL; any other navigation here (a link, Ctrl+K, Back) sets the box from it.
  const [seen, setSeen] = useState(key)
  if (seen !== key) {
    setSeen(key)
    if (arrived !== 'REPLACE') setText(params.get('q') ?? '')
  }
  useEffect(() => {
    // On a phone, focusing would open the keyboard over the page.
    if (arrived !== 'REPLACE' && window.matchMedia('(min-width: 760px)').matches) input.current?.focus()
  }, [key, arrived])

  const ask = (q: string) => {
    setText(q)
    setParams(q ? { q } : {}, { replace: true })
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Ask the board
      </h1>
      <form
        className="ask"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          input.current?.blur()
        }}
      >
        <input
          ref={input}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search or ask about something you own"
          placeholder="Try: monitor"
          value={text}
          onChange={(e) => ask(e.target.value)}
        />
        <button>Ask</button>
      </form>
      {!text.trim() && (
        <div className="eg">
          {EXAMPLES.map((q) => (
            <button
              type="button"
              key={q}
              onClick={() => {
                ask(q)
                heading.current?.focus()
              }}
            >
              {q}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite">
        {!ready ? null : !data.items.length ? (
          <p className="lead">
            Nothing on the board yet. <Link to="/items/new">Add an item</Link>, then ask about it.
          </p>
        ) : (
          <Result result={answer(text, data.items, today)} today={today} />
        )}
      </div>
    </>
  )
}
