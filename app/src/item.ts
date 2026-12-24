import { isArtKey } from './art/stickers'
import { ART_FOR_CATEGORY } from './kinds'
import { CATEGORIES, STATUSES, USES, type Attachment, type Category, type Data, type Item, type Status, type Use } from './types'

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const count = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback)

const isAttachment = (v: unknown): v is Attachment =>
  isObject(v) && typeof v.id === 'string' && typeof v.name === 'string' && typeof v.type === 'string' && typeof v.data === 'string' && v.data.startsWith('data:')

/** Fills fields added since an item was saved. Throws when the value is not a Bencho item. */
export function normalizeItem(raw: unknown): Item {
  if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.tag !== 'number') {
    throw new Error('Not a Bencho item')
  }
  const category: Category = CATEGORIES.includes(raw.category as Category) ? (raw.category as Category) : 'Other'
  return {
    id: raw.id,
    tag: raw.tag,
    name: raw.name,
    spec: text(raw.spec),
    art: isArtKey(raw.art) ? raw.art : ART_FOR_CATEGORY[category],
    use: USES.some(([u]) => u === raw.use) ? (raw.use as Use) : 'use',
    category,
    brand: text(raw.brand),
    model: text(raw.model),
    serial: text(raw.serial),
    quantity: Math.max(1, count(raw.quantity, 1)),
    purchaseDate: text(raw.purchaseDate),
    price: typeof raw.price === 'number' && Number.isFinite(raw.price) ? raw.price : null,
    store: text(raw.store),
    warrantyMonths: count(raw.warrantyMonths, 0),
    noWarranty: raw.noWarranty === true,
    location: text(raw.location),
    status: STATUSES.some(([s]) => s === raw.status) ? (raw.status as Status) : 'owned',
    person: text(raw.person),
    statusDate: text(raw.statusDate),
    salePrice: typeof raw.salePrice === 'number' && Number.isFinite(raw.salePrice) ? raw.salePrice : null,
    notes: text(raw.notes),
    attachments: Array.isArray(raw.attachments) ? raw.attachments.filter(isAttachment) : [],
    createdAt: count(raw.createdAt, 0),
    pos: count(raw.pos, 0),
  }
}

/** Reads stored or imported data. Throws rather than dropping anything it cannot read. */
export function normalizeData(raw: unknown): Data {
  if (!isObject(raw) || !Array.isArray(raw.items)) throw new Error('Not a Bencho backup')
  const items = raw.items.map(normalizeItem)
  const highest = items.reduce((n, i) => Math.max(n, i.tag), 0)
  return { items, nextTag: Math.max(count(raw.nextTag, 1), highest + 1) }
}
