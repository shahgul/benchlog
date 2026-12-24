import { drawing, kindKey } from '../art/drawing'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sticker } from '../components/Sticker'
import { day, money } from '../format'
import { usePageTitle } from '../hooks'
import { KINDS } from '../kinds'
import { boughtOn, spend } from '../search'
import { useStore } from '../store'
import { travels } from '../transition'
import type { Item } from '../types'

const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`

function totalText(items: Item[]) {
  const { total, known, unknown } = spend(items)
  if (!known) return 'no price recorded'
  return unknown ? `${money(total)}, not counting ${unknown} with no price recorded` : money(total)
}

const monthName = (month: number) => new Date(2000, month, 1).toLocaleDateString('en-IN', { month: 'short' })

export default function Recent() {
  usePageTitle('Recent purchases')
  const { data, ready } = useStore()
  const [picked, setPicked] = useState<number | null>(null)
  const [month, setMonth] = useState<number | null>(null)
  const dated = data.items.filter((i) => boughtOn(i)).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || b.tag - a.tag)
  const years = [...new Set(dated.map((i) => Number(i.purchaseDate.slice(0, 4))))]
  const year = picked !== null && years.includes(picked) ? picked : years[0]
  const items = dated.filter((i) => Number(i.purchaseDate.slice(0, 4)) === year)
  const months = Array.from({ length: 12 }, (_, m) => items.filter((i) => Number(i.purchaseDate.slice(5, 7)) === m + 1))
  // bars show money where prices are recorded, and a count of things where none are
  const priced = spend(items).known > 0
  const height = (bought: Item[]) => (priced ? spend(bought).total : bought.length)
  const tallest = Math.max(1, ...months.map(height))
  const shown = month === null ? items : months[month]
  const undated = data.items.length - dated.length

  return (
    <>
      <h1 tabIndex={-1}>New on the bench</h1>
      {!ready ? (
        <p className="lead">Loading your things.</p>
      ) : !data.items.length ? (
        <>
          <p className="lead">Nothing on the bench yet. Add something you bought and it shows up here.</p>
          <p className="actions">
            <Link className="btn primary" to="/items/new">
              Add an item
            </Link>
          </p>
        </>
      ) : !dated.length ? (
        <p className="lead">
          Nothing has a purchase date yet. <Link to="/">See the board</Link>
        </p>
      ) : (
        <>
          {/* the year and its total on the left, what each month cost on the right */}
          <div className="recent-top">
            <div>
              <div className="pick" role="group" aria-label="Year">
                {years.map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={y === year ? 'on' : ''}
                    aria-pressed={y === year}
                    onClick={() => {
                      setPicked(y)
                      setMonth(null)
                    }}
                  >
                    {y}
                  </button>
                ))}
              </div>
              <p className="lead" aria-live="polite">
                {things(shown.length)} bought in {month === null ? year : `${monthName(month)} ${year}`}. Spent: {totalText(shown)}.
              </p>
            </div>
            <div className="spend" role="group" aria-label={priced ? `Spend by month in ${year}` : `Things bought by month in ${year}`}>
              {months.map((bought, m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={month === m}
                  aria-label={`${monthName(m)}: ${things(bought.length)}${bought.length ? `, ${totalText(bought)}` : ''}`}
                  onClick={() => setMonth(month === m || !bought.length ? null : m)}
                >
                  <span className="bar" style={{ height: `${bought.length ? Math.max(8, (height(bought) / tallest) * 100) : 0}%` }} />
                  <span aria-hidden="true">{monthName(m).slice(0, 1)}</span>
                </button>
              ))}
            </div>
          </div>
          <ul className="bench">
            {shown.map((i) => {
              const k = KINDS[kindKey(i)]
              return (
                <li key={i.id}>
                  <Link to={`/items/${i.id}`} viewTransition>
                    <span className={`stand b-${k.group}`}>
                      <Sticker art={drawing(i)} style={travels(i.id)} />
                    </span>
                    <span className="cap">
                      <b>{i.name}</b>
                      <small>{day(i.purchaseDate)}</small>
                      {i.price != null && (
                        <span className="num">
                          {money(i.price)}
                          {i.quantity > 1 ? ` × ${i.quantity}` : ''}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {ready && undated > 0 && (
        <p className="note muted">
          {things(undated)} {undated === 1 ? 'has' : 'have'} no purchase date recorded, so {undated === 1 ? 'it is' : 'they are'} not listed here.
        </p>
      )}
    </>
  )
}
