import { useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { drawing } from '../art/drawing'
import { artMarkup, artSize, type DrawingKey } from '../art/stickers'
import { FOLDER_FAN, fansOut, plural, type Hanging } from '../folders'
import { useWide } from '../hooks'
import { KINDS, type Group } from '../kinds'
import Folder from './bits/Folder'
import { Sticker, Tag } from './Sticker'

/** The board's peg shade, as hex: the folder mixes its own shades from it. */
const PAINT: Record<Group, string> = { computers: '#d9a62f', screens: '#6f9fb4', parts: '#67996f', cameras: '#d07c62', power: '#9a84b4', home: '#c97d94' }

/** Where the stickers sit on a front 166 by 91: centre, box, tilt. The last one lies on top. */
const SPOTS: [number, number, number, number, number][] = [
  [42, 50, 56, 58, -15],
  [124, 50, 56, 58, 14],
  [83, 46, 64, 70, -3],
]
/** Wide drawings, such as lenses, would bunch up in a row, so they sit two above one. */
const WIDE_SPOTS: typeof SPOTS = [
  [44, 29, 68, 40, -13],
  [122, 31, 68, 40, 12],
  [82, 63, 76, 44, -3],
]
/** Two sit side by side, or one above the other when wide. */
const PAIR: typeof SPOTS = [
  [52, 47, 62, 68, -10],
  [114, 47, 62, 68, 9],
]
const WIDE_PAIR: typeof SPOTS = [
  [60, 31, 80, 46, -10],
  [106, 62, 80, 46, 8],
]
const spark = (x: number, y: number, r: number) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6z" fill="#fffdf8" stroke="#29233a" stroke-width="1.2" stroke-linejoin="round"/>`

/** The folder's front as one CSS image: its own drawings, stuck on like die-cut stickers. */
function front(arts: DrawingKey[]) {
  const [first, second] = artSize(arts[0])
  const wide = first > second
  const spots = arts.length === 2 ? (wide ? WIDE_PAIR : PAIR) : (wide ? WIDE_SPOTS : SPOTS).slice(-arts.length)
  const stickers = arts.map((art, n) => {
    const [x, y, boxW, boxH, tilt] = spots[n]
    const [w, h] = artSize(art)
    const k = Math.min(boxW / w, boxH / h)
    // the cut edge: the drawing's own shape, fattened, ink under cream
    const edge = (name: string, ink: string, width: number) =>
      `<style>.${name} *{fill:${ink}!important;stroke:${ink}!important;stroke-width:${width / k}px}.${name} .cable{fill:none!important;stroke-width:${(width * 2) / k}px}</style><g class="${name}">${artMarkup(art)}</g>`
    return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${k}) translate(${-w / 2} ${-h / 2})">${edge(`i${n}`, '#29233a', 8)}${edge(`c${n}`, '#fff1cc', 5)}${artMarkup(art)}</g>`
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 166 91" width="166" height="91">${stickers.join('')}${spark(13, 16, 1)}${spark(153, 80, 0.8)}${spark(148, 13, 0.55)}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/** Papers fan out only where there is room and they stay readable. Otherwise the board unfolds them. */
/** How far fanned papers reach to each side of their folder. */
const REACH = 240

export function KindFolder({ hanging, row, unfolded, onUnfold }: { hanging: Hanging; row: string; unfolded: boolean; onUnfold: () => void }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const wide = useWide()
  const pocket = useRef<HTMLLIElement>(null)
  // how far a folder near an edge steps inwards, so its papers stay on the screen
  const [nudge, setNudge] = useState(0)
  const { kind, items } = hanging
  const title = plural(kind, KINDS[kind].label)
  const fans = wide && fansOut(items.length)
  const fan = (next: boolean) => {
    // only when opening: the box already includes the step once it is open
    if (next && !open && pocket.current) {
      const box = pocket.current.getBoundingClientRect()
      const centre = box.left + box.width / 2
      setNudge(Math.max(0, REACH - centre) - Math.max(0, centre + REACH - document.documentElement.clientWidth))
    }
    setOpen(next)
  }
  return (
    <li ref={pocket} style={{ '--nudge': `${nudge}px` } as CSSProperties} data-peg={`folder-${kind}`} data-row={row} className={`pocket${open && fans ? ' open' : ''}`}>
      <Folder
        label={`${title} · ${items.length}`}
        color={PAINT[KINDS[kind].group]}
        paperColor="#fffdf8"
        variant="matte"
        theme="light"
        size={wide ? 0.88 : 0.46}
        tabPosition="left"
        draggable={false}
        zoomOnClick={false}
        intro={false}
        open={open && fans}
        onOpenChange={fans ? fan : onUnfold}
        style={{ '--front': front(items.slice(0, SPOTS.length).map(drawing)) } as CSSProperties}
        onItemClick={(_, n) => navigate(`/items/${items[n].id}`, { viewTransition: true })}
      >
        {items.slice(0, FOLDER_FAN).map((i) => (
          <span key={i.id} className="paper">
            <Sticker art={drawing(i)} />
            <b>{i.name}</b>
            <small>{i.spec}</small>
          </span>
        ))}
      </Folder>
      <Tag item={{ name: title, spec: unfolded && !fans ? 'Put them back' : `${items.length} ${items.length === 1 ? 'item' : 'items'}` }} />
    </li>
  )
}
