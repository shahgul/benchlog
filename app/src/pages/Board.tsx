import { drawing, kindKey } from '../art/drawing'
import { motion } from 'motion/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import CountUp from '../components/bits/CountUp'
import { Hung, Sticker, Tag } from '../components/Sticker'
import { day } from '../format'
import { usePageTitle } from '../hooks'
import { GROUPS, KINDS } from '../kinds'
import { sampleItems } from '../sample'
import { useStore } from '../store'
import { KindFolder } from '../components/KindFolder'
import { hangings } from '../folders'
import { USES, type Item, type Use } from '../types'

type Filter = Use | 'all'

// Kept while the app is open, so coming back from an item shows the same board.
let lastFilter: Filter = 'all'
// the drawings drop onto their pegs once, when the app is first opened
let arrived = false

const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`

/** "mini server" mid-sentence, while "SSD" and "USB-C cable" keep their capitals. */
const called = (i: Item) => (i.art === 'box' ? i.name : KINDS[kindKey(i)].label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()))

export default function Board() {
  usePageTitle('The board')
  const { data, ready, error, addMany } = useStore()
  const [filter, setFilter] = useState<Filter>(lastFilter)

  const [arrive] = useState(() => !arrived)
  const shown = ready && data.items.length > 0
  useEffect(() => {
    if (shown) arrived = true
  }, [shown])

  if (!ready) return null
  const items = [...data.items].sort((a, b) => a.tag - b.tag)

  if (!items.length) {
    // An unreadable list is not an empty one. The layout says what went wrong.
    if (error) return null
    return (
      <div className="bare">
        <div className="bare-board holes b-computers">
          {(['laptop', 'camera', 'charger'] as const).map((art) => (
            <Sticker key={art} art={art} className="sil" />
          ))}
        </div>
        <h1>Nothing on the board yet</h1>
        <p className="lead">Add something you own and it hangs here, tagged with its name and spec.</p>
        <div className="actions">
          <Link to="/items/new" className="btn primary" viewTransition>
            Add your first item
          </Link>
          <button type="button" className="btn" onClick={() => addMany(sampleItems())}>
            Load seven examples
          </button>
        </div>
      </div>
    )
  }

  const newest = items.filter((i) => i.purchaseDate).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || b.tag - a.tag)[0]
  const shows = (i: Item) => filter === 'all' || i.use === filter
  const left = items.filter(shows).length

  function pick(f: Filter) {
    lastFilter = f
    setFilter(f)
  }

  return (
    <>
      <h1>
        <CountUp from={arrive ? Math.min(2, items.length) : items.length} to={items.length} duration={0.9} trigger="load" /> {items.length === 1 ? 'thing' : 'things'} on the board
      </h1>
      {newest && (
        <p className="lead">
          Newest is the{' '}
          <Link to={`/items/${newest.id}`} viewTransition>
            {called(newest)}, {day(newest.purchaseDate)}
          </Link>
          .
        </p>
      )}
      <div className="pick" role="group" aria-label="Show by how it is used">
        {([['all', 'All'], ...USES] as const).map(([use, label]) => (
          <button key={use} type="button" aria-pressed={filter === use} onClick={() => pick(use)}>
            {filter === use && <motion.span layoutId="picked" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            {label} <span className="num">{use === 'all' ? items.length : items.filter((i) => i.use === use).length}</span>
          </button>
        ))}
      </div>
      <p className="said" aria-live="polite">
        {filter === 'all' ? 'Pick one to take everything else off the board.' : `${left} on the board. The outlines show where the rest hang.`}
      </p>
      <div className={`boards${arrive ? ' arrive' : ''}`}>
        {GROUPS.map(([group, title]) => {
          const hanging = items.filter((i) => KINDS[kindKey(i)].group === group)
          if (!hanging.length) return null
          // a board takes width in proportion to what hangs on it
          const pegs = hangings(hanging)
          const columns = pegs.reduce((n, h) => n + (h.folder ? 4 : KINDS[h.kind].span), 0)
          return (
            <section key={group} className={`board b-${group}`} style={{ '--n': columns } as CSSProperties} aria-labelledby={`g-${group}`}>
              <header>
                <h2 id={`g-${group}`}>{title}</h2>
                <span className="num">{things(hanging.length)}</span>
              </header>
              <ul className="hang holes">
                {pegs.map((h, n) => {
                  const [i] = h.items
                  if (h.folder) {
                    // a filtered board keeps only the matching papers in the folder
                    const kept = h.items.filter(shows)
                    return <KindFolder key={`${h.kind}-${h.part}-${filter}`} hanging={kept.length ? { ...h, items: kept } : h} off={!kept.length} />
                  }
                  return (
                    <li key={i.id}>
                      <Link className={`thing w${KINDS[h.kind].span}${shows(i) ? '' : ' off'}`} to={`/items/${i.id}`} inert={!shows(i)} viewTransition style={{ '--i': Math.min(n, 14) } as CSSProperties}>
                        <span className="sr">{KINDS[h.kind].label}: </span>
                        <Hung art={drawing(i)} id={i.id} />
                        <Tag item={i} />
                      </Link>
                    </li>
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
