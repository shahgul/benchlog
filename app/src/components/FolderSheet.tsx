import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { drawing } from '../art/drawing'
import type { Group } from '../kinds'
import type { Item } from '../types'
import { Sticker } from './Sticker'
import { travels } from '../transition'

/** What is in a folder, as a sheet from the bottom of a phone screen. */
export function FolderSheet({ title, group, items, onClose }: { title: string; group: Group; items: Item[]; onClose: () => void }) {
  const sheet = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    sheet.current?.showModal()
  }, [])

  return (
    <dialog ref={sheet} className={`sheet b-${group}`} aria-label={title} onClose={onClose} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" className="btn" onClick={() => sheet.current?.close()}>
            Close
          </button>
        </header>
        <ul className="rows">
          {items.map((i) => (
            <li key={i.id}>
              <Link className={`row b-${group}`} to={`/items/${i.id}`} viewTransition>
                <span className="pic">
                  <Sticker art={drawing(i)} style={travels(i.id)} />
                </span>
                <span>
                  <b>{i.name}</b>
                  <small>{i.spec}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  )
}
