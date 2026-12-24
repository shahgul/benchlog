import { useState } from 'react'
import type { ArtKey } from '../art/stickers'
import { KINDS } from '../kinds'
import { Sticker } from './Sticker'

/** The drawing an item will hang as, and a searchable wall of the others. */
export function KindPicker({ value, onPick }: { value: ArtKey; onPick: (art: ArtKey) => void }) {
  const [open, setOpen] = useState(false)
  const [find, setFind] = useState('')
  const shown = (Object.keys(KINDS) as ArtKey[]).filter((art) => KINDS[art].label.toLowerCase().includes(find.trim().toLowerCase()))

  return (
    <div className="kinds">
      <button type="button" className={`kind-now b-${KINDS[value].group}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Sticker art={value} />
        <span aria-live="polite">
          <small>Hangs as</small>
          <b>{KINDS[value].label}</b>
        </span>
        <span className="change">{open ? 'Close' : 'Change'}</span>
      </button>
      {open && (
        <>
          <input type="search" aria-label="Find a drawing" placeholder="Find a drawing" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
          <ul className="kind-wall">
            {shown.map((art) => (
              <li key={art}>
                <button
                  type="button"
                  className={`b-${KINDS[art].group}`}
                  aria-pressed={art === value}
                  onClick={() => {
                    onPick(art)
                    setOpen(false)
                    setFind('')
                  }}
                >
                  <Sticker art={art} />
                  {KINDS[art].label}
                </button>
              </li>
            ))}
          </ul>
          {!shown.length && <p className="muted">No drawing by that name. “Something else” holds it until one is drawn.</p>}
        </>
      )}
    </div>
  )
}
