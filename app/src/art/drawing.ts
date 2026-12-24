import type { Item } from '../types'
import type { ArtKey, DrawingKey } from './stickers'

type Named = Pick<Item, 'art' | 'name' | 'brand' | 'model'> & Partial<Pick<Item, 'spec'>>

/** Things saved as the plain box before they had a drawing: the first match names the kind. */
const BOXED: [RegExp, ArtKey][] = [
  [/\b(straightener|airstrait)\b/, 'straightener'],
  [/\bcurler\b/, 'curler'],
  [/\b(geyser|water heater)\b/, 'geyser'],
  [/\b(air purifier|purifier)\b/, 'purifier'],
  [/\b(washing machine|washer)\b/, 'washer'],
  [/\b(fridge|refrigerator)\b/, 'fridge'],
  [/\b(ac|air conditioner)\b/, 'ac'],
  [/\bfan\b/, 'fan'],
  [/\bwatch\b/, 'watch'],
  [/\b(eneloop|battery|batteries|rechargeables?|rechargeable cells)\b/, 'battery'],
  [/\bvacuum\b/, 'vacuum'],
  [/\begg boiler\b/, 'eggboiler'],
  [/\b(trimmer|shaver)\b/, 'trimmer'],
  [/\b(glucometer|glucose)\b/, 'glucometer'],
  [/\b(gamesir|gamepad|controller)\b/, 'gamepad'],
]

const words = (i: Named) => `${i.brand} ${i.name} ${i.model}`.toLowerCase()

/** The kind an item hangs as. A TV saved as a monitor, before TVs had their own drawing, counts as a TV. */
export function kindKey(i: Named): ArtKey {
  if (i.art === 'box') {
    const w = `${words(i)} ${(i.spec ?? '').toLowerCase()}`
    return BOXED.find(([match]) => match.test(w))?.[1] ?? 'box'
  }
  return i.art === 'monitor' && /\b(tv|television|bravia)\b/.test(words(i)) ? 'tv' : i.art
}

/** What to draw: phones and tablets differ by make, so two of them do not look the same. */
export function drawing(i: Named): DrawingKey {
  const w = words(i)
  // the colour the owner noted picks between bodies of one model
  const spec = (i.spec ?? '').toLowerCase()
  if (i.art === 'usbcable' && /\b[234][ -]?in[ -]?1\b/.test(w)) return 'usbcable-multi'
  if (i.art === 'lens') {
    // two focal lengths make a zoom, one makes a prime
    const form = /\d\s?-\s?\d+\s?mm/.test(w) ? 'zoom' : /\d\s?mm/.test(w) ? 'prime' : ''
    const make = /\btamron\b/.test(w) ? '-tamron' : /\bsigma\b/.test(w) ? '-sigma' : ''
    if (form) return `lens-${form}${make}` as DrawingKey
  }
  if (i.art === 'earbuds') {
    if (/\b(airpods|apple)\b/.test(w)) return 'earbuds-apple'
    if (/\b(galaxy|samsung)\b/.test(w)) return 'earbuds-samsung'
  }
  if (i.art === 'phone') {
    if (/\b(iphone|apple)\b/.test(w)) return /\bpro\b/.test(w) ? 'phone-apple' : 'phone-iphone'
    if (/\b(pixel|google)\b/.test(w)) return 'phone-pixel'
    if (/\b(samsung|galaxy)\b/.test(w)) return 'phone-samsung'
    if (/\bmoto(rola)? g\d/.test(w)) return 'phone-moto-g'
    if (/\b(moto|motorola)\b/.test(w)) return 'phone-moto-edge'
    if (/\brealme\b/.test(w)) return 'phone-realme'
    if (/\blg\b/.test(w)) return 'phone-lg'
  }
  if (i.art === 'tablet') {
    if (/\b(ipad|apple)\b/.test(w)) return 'tablet-apple'
    if (/\b(legion|redmagic|rog|gaming)\b/.test(w)) return 'tablet-gaming'
  }
  if (i.art === 'laptop' && /\b(predator|nitro|legion|rog|tuf|omen|alienware|gaming)\b/.test(w)) return 'laptop-gaming'
  if (i.art === 'phone' && /\bnokia (105|106|110|130|150|220|225|3310)\b/.test(w)) return /\b(purple|violet)\b/.test(spec) ? 'phone-keypad-purple' : 'phone-keypad'
  const kind = kindKey(i)
  if (kind === 'geyser' && /\b(instant|[1-5] ?l(itre)?)\b/.test(`${w} ${(i.spec ?? '').toLowerCase()}`)) return 'geyser-instant'
  return kind
}

/** First match wins, so the narrower word comes first: an "iPhone cable" is a cable. */
const TYPED: [RegExp, ArtKey][] = [
  [/\b(power ?bank)\b/, 'powerbank'],
  [/\b(hdmi|displayport)\b.*\bcable\b|\bdisplay cable\b/, 'dpcable'],
  [/\bcable\b/, 'usbcable'],
  [/\b(charger|adapter)\b/, 'charger'],
  ...BOXED,
  [/\b(earbuds?|buds\d?|airpods|airdopes)\b/, 'earbuds'],
  [/\b(headphones?|headset)\b/, 'headphones'],
  [/\b(lens|\d+ ?mm)\b|\d+mm\b/, 'lens'],
  [/\b(webcam)\b/, 'webcam'],
  [/\b(camera|mirrorless|dslr)\b/, 'camera'],
  [/\b(tv|television|bravia)\b/, 'tv'],
  [/\bmonitor\b/, 'monitor'],
  [/\b(laptop|macbook|thinkpad|extensa|predator|zenbook|vivobook)\b/, 'laptop'],
  [/\b(ipad|tablet|galaxy tab|legion tab)\b/, 'tablet'],
  [/\b(iphone|phone|pixel|galaxy [sazm]\d|moto|motorola|nokia|realme|redmi|oneplus)\b/, 'phone'],
  [/\bmouse\b/, 'mouse'],
  [/\bkeyboard\b/, 'keyboard'],
  [/\bspeaker\b/, 'speaker'],
  [/\b(mic|microphone)\b/, 'mic'],
  [/\b(ssd|nvme)\b/, 'ssd'],
  [/\b(hdd|hard (disk|drive)|my passport)\b/, 'hdd'],
  [/\b(rtx|gtx|graphics card)\b/, 'gpu'],
  [/\bmotherboard\b/, 'motherboard'],
  [/\b(ram|ddr[45])\b/, 'ram'],
  [/\bups\b/, 'ups'],
]

/** A drawing for a name as it is typed, or null when the words do not say. */
export function guessArt(name: string): ArtKey | null {
  const words = name.toLowerCase()
  return TYPED.find(([match]) => match.test(words))?.[1] ?? null
}
