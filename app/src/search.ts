import { kindKey } from './art/drawing'
// Deterministic answers about the owner's things. Pure: items and today in, data out.
import type { ArtKey } from './art/stickers'
import { day, money } from './format'
import { holding, isGone } from './holding'
import { GROUPS, KINDS } from './kinds'
import type { Item } from './types'
import { SOON_DAYS, warrantyOf } from './warranty'

export type Answer =
  | { kind: 'suggest'; recent: Item[] }
  | { kind: 'list'; title: string; items: Item[]; view: 'paid' | 'cover'; note?: string }
  | { kind: 'one'; item: Item; headline: string; detail: string; missed: string[]; also: Item[] }
  | { kind: 'hint'; text: string }
  | { kind: 'none'; title: string; text: string }

/** The purchase date as yyyy-mm-dd, or empty when it is not recorded. */
export const boughtOn = (i: Item) => (/^\d{4}-\d{2}-\d{2}$/.test(i.purchaseDate) ? i.purchaseDate : '')

/** Dated items, newest purchase first. */
const newest = (items: Item[]) =>
  items.filter(boughtOn).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || b.tag - a.tag)

export const boughtIn = (items: Item[], year: number) => newest(items).filter((i) => i.purchaseDate.startsWith(`${year}-`))

const paise = (i: Item) => Math.round((i.price ?? 0) * 100) * i.quantity

/** Price times quantity over the items that have a price, summed in paise. */
export function spend(items: Item[]) {
  const priced = items.filter((i) => i.price != null)
  return { total: priced.reduce((sum, i) => sum + paise(i), 0) / 100, known: priced.length, unknown: items.length - priced.length }
}

/** Other words people use for a kind of thing. */
const WORDS: Partial<Record<ArtKey, string>> = {
  laptop: 'notebook computer',
  phone: 'mobile smartphone',
  tablet: 'slate ereader',
  server: 'mini pc computer home server nas',
  monitor: 'screen display',
  tv: 'television screen',
  webcam: 'camera video',
  gpu: 'gpu video card graphics',
  cpu: 'cpu chip',
  motherboard: 'mainboard mobo',
  cooler: 'fan heatsink',
  ram: 'ram stick',
  ssd: 'storage drive disk',
  psu: 'psu smps',
  hdd: 'hdd storage disk',
  camera: 'body photo',
  lens: 'glass',
  headphones: 'headset',
  mic: 'mic',
  earbuds: 'earphones buds',
  ups: 'battery backup inverter',
  usbcable: 'usb wire lead',
  dpcable: 'displayport dp wire lead',
  charger: 'adapter power brick',
  powerbank: 'battery powerbank portable',
}

const FILL = new Set(
  'a an the is are was am my mine our me do does did have has had having own of on in at to for with and or it its this that these those what whats which who how any still under about tell show find please can could you there now get got be been from by many much where when wheres not no without will thing things item items all everything come came'.split(' '),
)

const ASK = {
  warranty: /^(warrant(y|ies)|guarantee|cover(ed|age)?|valid|expir(e|es|ed|ing|y)|end(s|ing|ed)?|soon|left|days?|run(s|ning)?|out|claim)$/,
  where: /^(kept|keep|stored|location|located)$/,
  price: /^(price|cost|costs|paid|pay|spent|spend|rupees)$/,
  bought: /^(bought|buy|purchased?|purchases|recent(ly)?|latest|newest|new|date|store|shop)$/,
  serial: /^(serial|model|number|sn)$/,
}
type Intent = keyof typeof ASK | 'about'

const split = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const stem = (x: string) => (x.length > 3 ? x.replace(/s$/, '') : x)

function parse(q: string) {
  const words = split(q.replace(/['’]s\b/gi, '')).filter((x) => x.length > 1)
  const has = (k: keyof typeof ASK) => words.some((x) => ASK[k].test(x))
  const where = has('where') || /\bwhere/i.test(q)
  const intent: Intent = has('serial')
    ? 'serial'
    : where && !words.some((x) => /^(buy|bought|purchased?)$/.test(x))
      ? 'where'
      : has('price') || /how much/i.test(q)
        ? 'price'
        : where || has('bought') || (/\bwhen\b/i.test(q) && !has('warranty'))
          ? 'bought'
          : has('warranty')
            ? 'warranty'
            : 'about'
  const keys = words.filter((x) => !FILL.has(x) && !Object.values(ASK).some((e) => e.test(x)))
  return { words, intent, keys }
}

function match(items: Item[], keys: string[]) {
  const seen = new Set<string>()
  const found: { item: Item; hit: number; score: number }[] = []
  for (const item of items) {
    const k = KINDS[kindKey(item)]
    const fields = (
      [
        [item.art === 'box' ? '' : k.label, 10],
        [`${WORDS[kindKey(item)] ?? ''} ${item.category}`, 8],
        [`${item.name} ${item.brand}`, 7],
        [item.spec, 6],
        [`${item.model} ${item.serial}`, 5],
        [`${k.group} ${GROUPS.find(([g]) => g === k.group)![1]}`, 3],
        [item.person, 5],
        [`${item.store} ${item.location}`, 2],
      ] as const
    ).map(([text, weight]) => [split(text).map(stem), weight] as const)
    let hit = 0
    let score = 0
    for (const key of keys.map(stem)) {
      let best = 0
      for (const [tokens, weight] of fields)
        for (const t of tokens) best = Math.max(best, t === key ? weight : key.length > 1 && t.startsWith(key) ? weight * 0.6 : 0)
      if (best) {
        hit++
        score += best
        seen.add(key)
      }
    }
    if (hit) found.push({ item, hit, score })
  }
  const most = Math.max(0, ...found.map((f) => f.hit))
  return {
    list: found.filter((f) => f.hit === most).sort((a, b) => b.score - a.score),
    missed: keys.filter((k) => !seen.has(stem(k))),
  }
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const days = (n: number) => count(n, 'day', 'days')

const list = (title: string, items: Item[], view: 'paid' | 'cover' = 'paid', note?: string): Answer => ({ kind: 'list', title, items, view, ...(note && { note }) })

const nothing = (title: string, text = ''): Answer => ({ kind: 'none', title, text })

function warrantyList(q: string, words: string[], items: Item[], today: Date): Answer | null {
  const all = items.filter((i) => !isGone(i)).map((item) => ({ item, w: warrantyOf(item, today) }))
  const dated = all.filter((x) => x.w.status !== 'none')
  const live = dated.filter((x) => x.w.daysLeft >= 0).sort((a, b) => a.w.daysLeft - b.w.daysLeft).map((x) => x.item)
  const soon = dated.filter((x) => x.w.status === 'soon').sort((a, b) => a.w.daysLeft - b.w.daysLeft).map((x) => x.item)
  const dead = dated.filter((x) => x.w.status === 'expired').sort((a, b) => b.w.daysLeft - a.w.daysLeft).map((x) => x.item)
  const bare = all.map((x) => x.item).filter((i) => !i.warrantyMonths)
  const undated = all.filter((x) => x.item.warrantyMonths && x.w.status === 'none').length
  const note = undated
    ? `${count(undated, 'more thing has', 'more things have')} a warranty but no purchase date, so the end date is unknown.`
    : undefined
  const any = (e: RegExp) => words.some((x) => e.test(x))
  const covers = (found: Item[], title: string, empty: string) =>
    found.length ? list(title, found, 'cover', note) : nothing(empty, note)

  if (/out of (warranty|cover)/i.test(q)) {
    const out = [...dead, ...bare]
    return covers(out, `${count(out.length, 'thing is', 'things are')} expired or without a recorded warranty`, 'Nothing is recorded as out of warranty')
  }
  if (any(/^expired$/)) return covers(dead, `${count(dead.length, 'thing has', 'things have')} expired`, 'Nothing has expired')
  if (any(/^(expir|end|soon|run)/))
    return covers(soon, `${count(soon.length, 'warranty ends', 'warranties end')} within ${SOON_DAYS} days`, `No warranty ends within ${SOON_DAYS} days`)
  if (/\b(no|without)( a)? (warrant|guarantee)/i.test(q))
    return bare.length
      ? list(`${count(bare.length, 'thing has', 'things have')} no warranty recorded`, bare, 'cover')
      : nothing('Everything has a warranty recorded')
  if (any(/^(cover|warrant|guarantee|valid|claim)/))
    return covers(live, `${count(live.length, 'thing is', 'things are')} covered`, 'Nothing is recorded as covered')
  return null
}

const priceOf = (i: Item) => (i.price == null ? 'Price not recorded.' : `${money(i.price)}${i.quantity > 1 ? ' each' : ''}.`)
const bought = (i: Item) => {
  const when = boughtOn(i)
  const price = i.price == null ? '' : ` for ${money(i.price)}${i.quantity > 1 ? ' each' : ''}`
  const date = when ? `Bought ${day(when)}${price}.` : 'Purchase date not recorded.'
  if (i.price == null) return `${date} Price not recorded.`
  return when ? date : `${date} Price ${priceOf(i)}`
}

function say(i: Item, intent: Intent, words: string[], today: Date): [string, string] {
  const when = boughtOn(i)
  const who = holding(i)
  // once someone else has it, the old shelf is not where it is
  const kept = who ? `${who}.` : i.location ? `${i.location}.` : 'Where it is kept is not recorded.'
  switch (intent) {
    case 'about':
      return [i.spec ? `${i.spec}.` : `${i.name}.`, `${i.spec ? `${i.name}. ` : ''}${kept} ${bought(i)}`]
    case 'where':
      return [kept, !who && i.location ? `That is where the ${i.name} is kept.` : i.name]
    case 'price': {
      const paid = `${i.store ? `Paid at ${i.store}` : 'Store not recorded'}${when ? `${i.store ? ' on' : '. Bought'} ${day(when)}` : '. Purchase date not recorded'}.`
      const total = i.price != null && i.quantity > 1 ? ` ${i.quantity} of these, ${money(spend([i]).total)} in all.` : ''
      return [priceOf(i), paid + total]
    }
    case 'bought':
      return [
        when ? `Bought ${day(when)}.` : 'Purchase date not recorded.',
        `${i.store ? `From ${i.store}.` : 'Store not recorded.'} ${i.price == null ? priceOf(i) : `Price ${priceOf(i)}`}`,
      ]
    case 'serial':
      return [i.serial ? `${i.serial}.` : 'Serial not recorded.', i.model ? `Model ${i.model}.` : 'Model not recorded.']
    case 'warranty': {
      const w = warrantyOf(i, today)
      const detail = `${KINDS[kindKey(i)].label}: ${i.name}`
      if (!i.warrantyMonths) return ['No warranty is recorded for it.', detail]
      if (!w.end) return [`It has a ${i.warrantyMonths} month warranty, but the purchase date is not recorded, so the end date is unknown.`, detail]
      const askedExpired = words.includes('expired')
      if (w.status === 'expired') return [`${askedExpired ? 'Yes' : 'No'}, it expired on ${day(w.end)}, ${days(-w.daysLeft)} ago.`, detail]
      const left = w.daysLeft === 0 ? 'it ends today' : `${days(w.daysLeft)} left`
      return [`${askedExpired ? 'No' : 'Yes'}, covered until ${day(w.end)}, ${left}.`, detail]
    }
  }
}

export function answer(q: string, items: Item[], today: Date): Answer {
  if (!q.trim()) return { kind: 'suggest', recent: newest(items).slice(0, 4) }
  const { words, intent, keys } = parse(q)

  if (/\b(new|for the|pc) build\b/i.test(q)) {
    const build = items.filter((i) => i.use === 'build')
    return build.length
      ? list(`${count(build.length, 'part is', 'parts are')} waiting for the new build`, build)
      : nothing('Nothing is marked for the new build')
  }

  if (!keys.length) {
    if (intent === 'bought') {
      const latest = newest(items).slice(0, 5)
      return latest.length
        ? list(latest.length === 1 ? 'Your latest purchase' : `Your ${latest.length} latest purchases`, latest)
        : nothing('No purchase dates are recorded')
    }
    return warrantyList(q, words, items, today) ?? { kind: 'hint', text: 'Name a thing too, like monitor, lens or charger.' }
  }

  if (words.some((x) => /^parts?$/.test(x))) {
    const parts = items.filter((i) => KINDS[kindKey(i)].group === 'parts' || i.category === 'PC part')
    return parts.length ? list('Your PC parts', parts) : nothing('No PC parts on the board')
  }

  const { list: found, missed } = match(items, keys)
  if (!found.length) return nothing(`Nothing called “${keys.join(' ')}” on the board`, 'Try the plain word for it, like phone, lens or cable.')

  const close = found.filter((f) => f.score >= 5 || f === found[0])
  if (found.filter((f) => f.score === found[0].score).length > 1)
    return list(`${count(close.length, 'thing matches', 'things match')} “${keys.join(' ')}”`, close.map((f) => f.item))

  const { item } = found[0]
  const [headline, detail] = say(item, intent, words, today)
  return { kind: 'one', item, headline, detail, missed, also: found.slice(1, 5).filter((f) => f.score >= 5).map((f) => f.item) }
}
