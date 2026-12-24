import { drawing, kindKey } from '../art/drawing'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { KINDS } from '../kinds'
import type { Item } from '../types'
import { Sticker } from './Sticker'
import { travels } from '../transition'

/** A long tag, used in lists. `children` are the lines under the name. */
export function ItemRow({ item, children, end }: { item: Item; children?: ReactNode; end?: ReactNode }) {
  const k = KINDS[kindKey(item)]
  return (
    <li>
      <Link className={`row b-${k.group}`} to={`/items/${item.id}`} viewTransition>
        <span className="pic">
          <Sticker art={drawing(item)} style={travels(item.id)} />
        </span>
        <span>
          <b>{k.label}</b>
          <small>{item.name}</small>
          {children && <small>{children}</small>}
        </span>
        {end}
      </Link>
    </li>
  )
}
