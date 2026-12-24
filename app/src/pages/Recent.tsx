import { drawing, kindKey } from '../art/drawing'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ItemRow } from '../components/ItemRow'
import { Sticker } from '../components/Sticker'
import { day, money } from '../format'
import { usePageTitle } from '../hooks'
import { KINDS } from '../kinds'
import { boughtIn, boughtOn, spend } from '../search'
import { useStore } from '../store'
import { travels } from '../transition'
import type { Item } from '../types'

const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`

function totalText(items: Item[]) {
  const { total, known, unknown } = spend(items)
  if (!known) return 'no price recorded'
  return unknown ? `${money(total)}, not counting ${unknown} with no price recorded` : money(total)
}

const monthName = (month: string) => new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })

export default function Recent() {
  usePageTitle('Recent purchases')
  const { data, ready } = useStore()
  const [year] = useState(() => new Date().getFullYear())
  const items = boughtIn(data.items, year)
  const months = new Map<string, Item[]>()
  for (const i of items) {
    const month = i.purchaseDate.slice(0, 7)
    months.set(month, [...(months.get(month) ?? []), i])
  }
  const undated = data.items.filter((i) => !boughtOn(i)).length
  const older = data.items
    .filter((i) => boughtOn(i) && i.purchaseDate < `${year}-01-01`)
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))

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
      ) : !items.length ? (
        <p className="lead">
          Nothing bought in {year} is recorded. <Link to="/">See the board</Link>
        </p>
      ) : (
        <p className="lead">
          {things(items.length)} bought in {year}. Spent: {totalText(items)}.
        </p>
      )}

      {[...months].map(([month, bought]) => (
        <section className="month" key={month} aria-labelledby={`m-${month}`}>
          <div>
            <h2 id={`m-${month}`}>{monthName(month)}</h2>
            <span className="num">{totalText(bought)}</span>
          </div>
          <ul className="bench">
            {bought.map((i) => {
              const k = KINDS[kindKey(i)]
              return (
                <li key={i.id}>
                  <Link to={`/items/${i.id}`} viewTransition>
                    <span className={`stand b-${k.group}`}>
                      <Sticker art={drawing(i)} style={travels(i.id)} />
                    </span>
                    <span className="cap">
                      <b>{k.label}</b>
                      <small>{i.name}</small>
                      <small>{day(i.purchaseDate)}</small>
                      <span className={`num${i.price == null ? ' unpriced' : ''}`}>
                        {i.price == null ? 'Price not recorded' : `${money(i.price)}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {ready && !items.length && older.length > 0 && (
        <section className="sec">
          <h2>Bought before {year}</h2>
          <ul className="rows">
            {older.slice(0, 4).map((i) => (
              <ItemRow key={i.id} item={i}>
                {day(i.purchaseDate)}
              </ItemRow>
            ))}
          </ul>
        </section>
      )}

      {ready && undated > 0 && (
        <p className="note muted">
          {things(undated)} {undated === 1 ? 'has' : 'have'} no purchase date recorded, so {undated === 1 ? 'it is' : 'they are'} not listed here.
        </p>
      )}
    </>
  )
}
