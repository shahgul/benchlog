import { artMarkup, artSize, type ArtKey } from '../art/stickers'
import type { Item } from '../types'

export function Sticker({ art, className }: { art: ArtKey; className?: string }) {
  const [w, h] = artSize(art)
  return <svg className={className} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: artMarkup(art) }} />
}

/** A drawing hanging in front of its painted outline. */
export function Hung({ art }: { art: ArtKey }) {
  return (
    <span className="art">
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
