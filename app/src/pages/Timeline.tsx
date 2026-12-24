import { Link } from 'react-router-dom'
import { ItemRow } from '../components/ItemRow'
import { Sticker } from '../components/Sticker'
import { day, leftText } from '../format'
import { usePageTitle } from '../hooks'
import { useStore } from '../store'
import { WarrantyQueue } from '../components/WarrantyQueue'
import { isGone } from '../holding'
import type { Item } from '../types'
import { parseDate, SOON_DAYS, warrantyOf, type Warranty } from '../warranty'
import '../styles/places.css'

const WORD = { expired: 'Ended', soon: 'Ends soon', active: 'Covered', none: '' }

const GROUPED = [
  ['soon', `Ends within ${SOON_DAYS} days`],
  ['active', 'Covered'],
  ['expired', 'Ended'],
] as const

interface Line {
  item: Item
  w: Warranty
  end: Date
}

/** Whole years around every purchase, every end date and today, so all of it fits the width. */
function scaleOf(lines: Line[], today: Date) {
  const starts = lines.map((l) => parseDate(l.item.purchaseDate).getTime())
  const first = new Date(Math.min(today.getTime(), ...starts)).getFullYear()
  const last = new Date(Math.max(today.getTime(), ...lines.map((l) => l.end.getTime()))).getFullYear()
  const from = new Date(first, 0, 1).getTime()
  const span = new Date(last + 1, 0, 1).getTime() - from
  const at = (t: number) => ((t - from) / span) * 100
  // No more than six labels, which is what fits on a phone.
  const step = Math.ceil((last - first + 1) / 6)
  const years: { year: number; left: number }[] = []
  for (let year = first; year <= last; year += step) years.push({ year, left: at(new Date(year, 0, 1).getTime()) })
  return { at, years }
}

function startOfToday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export default function Timeline() {
  usePageTitle('Timeline')
  const { data, ready, error } = useStore()

  if (!ready) return null

  if (!data.items.length) {
    // An unreadable list is not an empty one. The layout says what went wrong.
    if (error) return null
    return (
      <div className="bare">
        <div className="bare-board holes b-power">
          {(['ups', 'charger', 'powerbank'] as const).map((art) => (
            <Sticker key={art} art={art} className="sil" />
          ))}
        </div>
        <h1>No warranties yet</h1>
        <p className="lead">Add something you own with its purchase date and warranty length, and it shows up here.</p>
        <div className="actions">
          <Link to="/items/new" className="btn primary">
            Add your first item
          </Link>
        </div>
      </div>
    )
  }

  const today = startOfToday()
  const lines: Line[] = data.items
    .filter((item) => !isGone(item))
    .flatMap((item) => {
      const w = warrantyOf(item, today)
      return w.end ? [{ item, w, end: w.end }] : []
    })
    .sort((a, b) => a.end.getTime() - b.end.getTime() || a.item.tag - b.item.tag)

  if (!lines.length) {
    return (
      <>
        <h1>Timeline</h1>
        <p className="lead">Warranties you record are drawn here, with the ones ending soonest first.</p>
        <WarrantyQueue />
      </>
    )
  }

  const { at, years } = scaleOf(lines, today)
  const todayAt = at(today.getTime())

  return (
    <>
      <h1>Timeline</h1>
      <p className="lead">The upright line is today, {day(today)}.</p>
      <WarrantyQueue />

      <div className="tl">
        <div className="tl-axis num" aria-hidden="true">
          <div>
            <span className="tl-now" style={{ left: `${todayAt}%`, transform: `translateX(-${todayAt}%)` }}>
              Today
            </span>
            {years.map((y) => (
              <span key={y.year} className="tl-year" style={{ left: `${y.left}%` }}>
                {y.year}
              </span>
            ))}
          </div>
        </div>

        {GROUPED.map(([status, title]) => {
          const group = lines.filter((l) => l.w.status === status)
          // ended ones read newest first
          if (status === 'expired') group.reverse()
          if (!group.length) return null
          return (
            <section className="sec" key={status} aria-labelledby={`tl-${status}`}>
              <h2 id={`tl-${status}`}>
                {title} <span className="num">{group.length}</span>
              </h2>
              <ul className="rows tl-rows">
          {group.map(({ item, w, end }) => {
            const start = at(parseDate(item.purchaseDate).getTime())
            return (
              <ItemRow key={item.id} item={item}>
                <span className="tl-status num" data-status={w.status}>
                  <span className="tl-word">{WORD[w.status]}</span> {leftText(item)}, {day(end)}
                </span>
                <span className="tl-track" aria-hidden="true">
                  {years.map((y) => (
                    <span key={y.year} className="tl-grid" style={{ left: `${y.left}%` }} />
                  ))}
                  <span className="tl-bar" data-status={w.status} style={{ left: `${start}%`, width: `${at(end.getTime()) - start}%` }} />
                  <span className="tl-today" style={{ left: `${todayAt}%` }} />
                </span>
              </ItemRow>
            )
          })}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
