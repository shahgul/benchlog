import { drawing, kindKey } from '../art/drawing'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { artSize } from '../art/stickers'
import { Hung, Sticker, Tag } from '../components/Sticker'
import { holding, isGone } from '../holding'
import { usePageTitle } from '../hooks'
import { KINDS } from '../kinds'
import { useStore } from '../store'
import type { Item } from '../types'
import '../styles/places.css'

const UNFILED = 'Not filed yet'
const PAINT = ['b-computers', 'b-screens', 'b-parts', 'b-cameras', 'b-power', 'b-home']

const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`

interface Place {
  key: string
  name: string
  items: Item[]
}

/** One place per location, ignoring case and stray spaces. The fullest first, unfiled last. */
function placesOf(items: Item[]): Place[] {
  const map = new Map<string, Place>()
  for (const item of [...items].sort((a, b) => a.tag - b.tag)) {
    // a lent thing is not on its shelf, and one with someone else may have no shelf of yours
    const at = item.status === 'lent' ? holding(item) : item.location.trim() || holding(item)
    const name = at.replace(/\s+/g, ' ')
    const key = name.toLowerCase()
    const place = map.get(key) ?? { key, name: name || UNFILED, items: [] }
    place.items.push(item)
    map.set(key, place)
  }
  return [...map.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || b.items.length - a.items.length || a.name.localeCompare(b.name))
}

export default function Places() {
  usePageTitle('Places')
  const { data, ready, error } = useStore()

  if (!ready) return null

  if (!data.items.length) {
    // An unreadable list is not an empty one. The layout says what went wrong.
    if (error) return null
    return (
      <div className="bare">
        <div className="bare-board holes b-screens">
          {(['box', 'usbcable', 'hdd'] as const).map((art) => (
            <Sticker key={art} art={art} className="sil" />
          ))}
        </div>
        <h1>No places yet</h1>
        <p className="lead">Add something you own, say where it is kept, and it gets a shelf here.</p>
        <div className="actions">
          <Link to="/items/new" className="btn primary">
            Add your first item
          </Link>
        </div>
      </div>
    )
  }

  const places = placesOf(data.items.filter((i) => !isGone(i)))

  return (
    <>
      <h1>Places</h1>
      <p className="lead">Where everything is kept, one board for each place.</p>
      <div className="shelves">
        {places.map((place, n) => (
          <section key={place.key} className={`board ${PAINT[n % PAINT.length]}`} aria-labelledby={`place-${n}`} style={{ '--n': place.items.length } as CSSProperties}>
            <header>
              <h2 id={`place-${n}`}>{place.name}</h2>
              <span className="num">{things(place.items.length)}</span>
            </header>
            <ul className="pegs holes">
              {place.items.map((item) => (
                <li key={item.id}>
                  <Link className="thing" to={`/items/${item.id}`} viewTransition>
                    <span className="sr">{KINDS[kindKey(item)].label}: </span>
                    <span className="hold" style={{ '--w': artSize(drawing(item))[0] } as CSSProperties}>
                      <Hung art={drawing(item)} id={item.id} />
                    </span>
                    <Tag item={item} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
