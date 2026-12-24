import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { drawing } from '../art/drawing'
import { artMarkup, artSize, type DrawingKey } from '../art/stickers'
import { plural, type Hanging } from '../folders'
import { KINDS, type Group } from '../kinds'
import Folder from './bits/Folder'
import { Sticker } from './Sticker'

/** The board's peg shade, as hex: the folder mixes its own shades from it. */
const PAINT: Record<Group, string> = { computers: '#d9a62f', screens: '#6f9fb4', parts: '#67996f', cameras: '#d07c62', power: '#9a84b4' }

/** A drawing as a CSS image, for the sticker on the folder's front. */
const picture = (art: DrawingKey) => {
  const [w, h] = artSize(art)
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${artMarkup(art)}</svg>`)}")`
}

export function KindFolder({ hanging, off }: { hanging: Hanging; off: boolean }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { kind, items, part, parts } = hanging
  const title = `${plural(kind, KINDS[kind].label)}${parts > 1 ? ` ${part}` : ''}`
  return (
    <li className={`pocket${off ? ' off' : ''}${open ? ' open' : ''}`} inert={off}>
      <Folder
        label={`${title} · ${items.length}`}
        color={PAINT[KINDS[kind].group]}
        paperColor="#fffdf8"
        variant="matte"
        theme="light"
        size={0.74}
        tabPosition="left"
        draggable={false}
        zoomOnClick={false}
        intro={false}
        onOpenChange={setOpen}
        style={{ '--front': picture(drawing(items[0])) } as CSSProperties}
        onItemClick={(_, n) => navigate(`/items/${items[n].id}`, { viewTransition: true })}
      >
        {items.map((i) => (
          <span key={i.id} className="paper">
            <Sticker art={drawing(i)} />
            <b>{i.name}</b>
            <small>{i.spec}</small>
          </span>
        ))}
      </Folder>
    </li>
  )
}
