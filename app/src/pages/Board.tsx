import { drawing, kindKey } from '../art/drawing'
import { motion } from 'motion/react'
import { flushSync } from 'react-dom'
import { Fragment, useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import CountUp from '../components/bits/CountUp'
import { Hung, Sticker, Tag } from '../components/Sticker'
import { day } from '../format'
import { usePageTitle, useWide } from '../hooks'
import { GROUPS, KINDS } from '../kinds'
import { sampleItems } from '../sample'
import { useStore } from '../store'
import { KindFolder } from '../components/KindFolder'
import { Peek } from '../components/Peek'
import { glide, usePegs } from '../components/usePegs'
import { byPlace, rearrange } from '../order'
import { fansOut, hangings } from '../folders'
import { holding, isGone, people, samePerson } from '../holding'
import { ItemRow } from '../components/ItemRow'
import { USES, type Item, type Use } from '../types'

type Filter = Use | 'all'

// Kept while the app is open, so coming back from an item shows the same board.
let lastFilter: Filter = 'all'
// the folders lying unfolded on their boards
let lastUnfolded: string[] = []
// null shows everyone's, '' only what you have yourself
let lastWho: string | null = null
// the drawings drop onto their pegs once, when the app is first opened
let arrived = false

const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`

/** "mini server" mid-sentence, while "SSD" and "USB-C cable" keep their capitals. */
const called = (i: Item) => (i.art === 'box' ? i.name : KINDS[kindKey(i)].label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()))

export default function Board() {
  usePageTitle('The board')
  const { data, ready, error, addMany, save } = useStore()
  const [filter, setFilter] = useState<Filter>(lastFilter)
  const [who, setWho] = useState(lastWho)
  useEffect(() => {
    lastWho = who
  }, [who])

  const [arrive, setArrive] = useState(() => !arrived)
  const shown = ready && data.items.length > 0
  useEffect(() => {
    if (shown) arrived = true
  }, [shown])

  const [unfolded, setUnfolded] = useState(lastUnfolded)
  useEffect(() => {
    lastUnfolded = unfolded
  }, [unfolded])
  const wide = useWide()
  const [peeking, setPeeking] = useState<string | null>(null)
  // what hangs on each board right now, by peg, so a drop knows what it moved
  const hung: { peg: string; items: Item[] }[][] = []
  const shift = (peg: string, to: (at: number, row: { peg: string }[]) => number) => {
    const row = hung.find((r) => r.some((h) => h.peg === peg))
    if (!row) return
    const from = row.findIndex((h) => h.peg === peg)
    const changed = rearrange(row.map((h) => h.items), from, to(from, row))
    if (changed.length) glide(() => flushSync(() => changed.forEach(save)))
    setArrive(false)
  }
  const boards = usePegs({
    peek: setPeeking,
    move: (peg, onto) => shift(peg, (_, row) => row.findIndex((h) => h.peg === onto)),
  })

  if (!ready) return null
  const all = [...data.items].sort(byPlace)
  const items = all.filter((i) => !isGone(i))
  const peeked = items.find((i) => i.id === peeking)
  const gone = all.filter(isGone)

  if (!all.length) {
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
  const holders = people(items)
  // a name can leave the list, when its last thing comes back
  const picked = who && !holders.some((p) => samePerson(p, who)) ? null : who
  const shows = (i: Item) => (filter === 'all' || i.use === filter) && (picked === null || samePerson(i.person, picked))
  const left = items.filter(shows)
  const filtering = filter !== 'all' || picked !== null
  const narrowedTo = [filter !== 'all' && USES.find(([u]) => u === filter)![1], picked !== null && (picked || 'With me')].filter(Boolean).join(', ')

  function pick(f: Filter) {
    lastFilter = f
    setFilter(f)
    setArrive(false)
  }

  function pickWho(name: string | null) {
    setWho(name)
    setArrive(false)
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
      <div className="filters">
        <div className="ribbons">
          <div className="pick" role="group" aria-label="Show by how it is used">
            {([['all', 'All'], ...USES] as const)
              .filter(([use]) => use === 'all' || use === filter || items.some((i) => i.use === use))
              .map(([use, label]) => (
              <button key={use} type="button" aria-pressed={filter === use} onClick={() => pick(use)}>
                {filter === use && <motion.span layoutId="picked" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                {label} <span className="num">{use === 'all' ? items.length : items.filter((i) => i.use === use).length}</span>
              </button>
            ))}
          </div>
          {holders.length > 0 && (
            <div className="pick" role="group" aria-label="Show by who has it">
              {[null, '', ...holders]
                .filter((name) => name !== '' || picked === '' || items.some((i) => !i.person.trim()))
                .map((name) => (
                <button key={name ?? '*'} type="button" aria-pressed={picked === name} onClick={() => pickWho(name)}>
                  {picked === name && <motion.span layoutId="holder" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  {name === null ? 'Anyone' : name || 'With me'} <span className="num">{name === null ? items.length : items.filter((i) => samePerson(i.person, name)).length}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {/* beside the filters, so the board does not jump when it appears */}
        <div className="said" aria-live="polite">
          {filtering && (
            <p className="showing">
              <span>
                Showing <b>{narrowedTo}</b> · <b className="num">{left.length}</b> of {items.length}
              </span>
              <button
                type="button"
                aria-label="Clear the filter"
                onClick={() => {
                  pick('all')
                  pickWho(null)
                }}
              >
                <span aria-hidden="true">✕</span> <span className="word">Clear</span>
              </button>
            </p>
          )}
        </div>
      </div>
      {filtering && !left.length && <p className="lead">Nothing matches both. Clear the filter to see everything.</p>}
      <div ref={boards} className={`boards${arrive ? ' arrive' : ''}`}>
        {GROUPS.map(([group, title]) => {
          const hanging = left.filter((i) => KINDS[kindKey(i)].group === group)
          if (!hanging.length) return null
          // a board takes width in proportion to what hangs on it
          const pegs = hangings(hanging)
          const columns = pegs.reduce((n, h) => n + (h.folder ? 4 : KINDS[h.kind].span), 0)
          hung.push(pegs.map((h) => ({ peg: h.folder ? `folder-${h.kind}` : h.items[0].id, items: h.items })))
          const hangOne = (i: Item, n: number, row: string, out = false) => {
            const kind = kindKey(i)
            return (
              <li key={i.id}>
                <Link data-peg={i.id} data-row={row} className={`thing w${KINDS[kind].span}${i.status === 'lent' ? ' away' : ''}${out ? ' unfolded' : ''}`} to={`/items/${i.id}`} viewTransition style={{ '--i': Math.min(n, 14) } as CSSProperties}>
                  <span className="sr">
                    {KINDS[kind].label}{i.status === 'lent' && `, ${holding(i)}`}:{' '}
                  </span>
                  <Hung art={drawing(i)} id={i.id} />
                  <Tag item={i} />
                </Link>
              </li>
            )
          }
          return (
            <section key={group} className={`board b-${group}`} style={{ '--n': columns } as CSSProperties} aria-labelledby={`g-${group}`}>
              <header>
                <h2 id={`g-${group}`}>{title}</h2>
                <span className="num">{things(hanging.length)}</span>
              </header>
              <ul className="hang holes">
                {pegs.map((h, n) => {
                  if (!h.folder) return hangOne(h.items[0], n, group)
                  const out = unfolded.includes(h.kind) && !(wide && fansOut(h.items.length))
                  // what has been unfolded is rearranged among itself
                  if (out) hung.push(h.items.map((i) => ({ peg: i.id, items: [i] })))
                  return (
                    <Fragment key={`${h.kind}-${filter}-${picked}`}>
                      <KindFolder hanging={h} row={group} unfolded={out} onUnfold={() => setUnfolded((u) => (u.includes(h.kind) ? u.filter((k) => k !== h.kind) : [...u, h.kind]))} />
                      {out && h.items.map((i, m) => hangOne(i, m, `folder-${h.kind}`, true))}
                    </Fragment>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
      {peeked && <Peek key={peeked.id} item={peeked} onClose={() => setPeeking(null)} onSave={save} onStep={(by) => shift(peeked.id, (at, row) => Math.max(0, Math.min(row.length - 1, at + by)))} />}
      {gone.length > 0 && (
        <details className="sec gone">
          <summary>
            No longer with you <span className="num">{gone.length}</span>
          </summary>
          <ul className="rows">
            {gone.map((i) => (
              <ItemRow key={i.id} item={i}>
                {[i.spec, holding(i), day(i.statusDate)].filter(Boolean).join(' · ')}
              </ItemRow>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
