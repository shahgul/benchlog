import type { Item } from '../types'
import type { ArtKey, DrawingKey } from './stickers'

type Named = Pick<Item, 'art' | 'name' | 'brand' | 'model'>

const words = (i: Named) => `${i.brand} ${i.name} ${i.model}`.toLowerCase()

/** The kind an item hangs as. A TV saved as a monitor, before TVs had their own drawing, counts as a TV. */
export function kindKey(i: Named): ArtKey {
  return i.art === 'monitor' && /\b(tv|television|bravia)\b/.test(words(i)) ? 'tv' : i.art
}

/** What to draw: phones and tablets differ by make, so two of them do not look the same. */
export function drawing(i: Named): DrawingKey {
  const w = words(i)
  if (i.art === 'phone') {
    if (/\b(iphone|apple)\b/.test(w)) return 'phone-apple'
    if (/\b(pixel|google)\b/.test(w)) return 'phone-pixel'
    if (/\b(samsung|galaxy)\b/.test(w)) return 'phone-samsung'
  }
  if (i.art === 'tablet') {
    if (/\b(ipad|apple)\b/.test(w)) return 'tablet-apple'
    if (/\b(legion|redmagic|rog|gaming)\b/.test(w)) return 'tablet-gaming'
  }
  return kindKey(i)
}
