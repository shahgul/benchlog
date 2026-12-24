import { artMarkup, artSize, type DrawingKey } from '../art/stickers'
import type { Item } from '../types'
import type { CSSProperties } from 'react'
import { travels } from '../transition'

export function Sticker({ art, className, style }: { art: DrawingKey; className?: string; style?: CSSProperties }) {
  const [w, h] = artSize(art)
  return <svg className={className} style={style} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: artMarkup(art) }} />
}

/** A drawing hanging in front of its painted outline. */
export function Hung({ art, id }: { art: DrawingKey; id?: string }) {
  // --ar lets a phone give every drawing the same height without stretching it
  return (
    <span className="art" style={{ ...(id ? travels(id) : {}), '--ar': artSize(art)[0] / artSize(art)[1] } as CSSProperties}>
      <Sticker art={art} className="sil" />
      <Sticker art={art} className="live" />
    </span>
  )
}

/** The swing tag: name and spec, nothing else. */
export function Tag({ item }: { item: Pick<Item, 'name' | 'spec'> }) {
  return (
    <span className="tag">
      {item.spec && <span className="spec">{item.spec}</span>}
      <span className="txt">
        <b>{item.name}</b>
      </span>
    </span>
  )
}
