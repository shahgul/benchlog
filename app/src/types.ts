import type { ArtKey } from './art/stickers'

export const CATEGORIES = [
  'Laptop',
  'Tablet',
  'Phone',
  'Monitor',
  'TV',
  'Camera',
  'Audio',
  'Storage',
  'Charger',
  'Cable',
  'PC part',
  'Other',
] as const

export type Category = (typeof CATEGORIES)[number]

/** Every category gets a wire colour, like colour-coded cable ties. */
export const CATEGORY_COLOR: Record<Category, string> = {
  Laptop: '#66a3ff',
  Tablet: '#4fd1c5',
  Phone: '#8bd450',
  Monitor: '#b48cff',
  TV: '#8f9bff',
  Camera: '#ff9f43',
  Audio: '#ff7eb6',
  Storage: '#7fd7ff',
  Charger: '#e9f0ea',
  Cable: '#c8e65a',
  'PC part': '#3b8a68',
  Other: '#9bb0a6',
}

export const USES = [
  ['use', 'In use'],
  ['carry', 'Carried'],
  ['store', 'Stored'],
  ['build', 'For the new build'],
] as const

export type Use = (typeof USES)[number][0]

export const STATUSES = [
  ['owned', 'Owned'],
  ['lent', 'Lent out'],
  ['given', 'Given away'],
  ['sold', 'Sold'],
  ['lost', 'Lost'],
  ['binned', 'Binned'],
] as const

export type Status = (typeof STATUSES)[number][0]

export interface Attachment {
  id: string
  name: string
  type: string
  data: string // data URL
}

export interface Item {
  id: string
  tag: number
  name: string
  /** The one thing that tells it apart, shown on its tag. */
  spec: string
  /** Which drawing hangs on the board. */
  art: ArtKey
  use: Use
  category: Category
  brand: string
  model: string
  serial: string
  quantity: number
  purchaseDate: string // yyyy-mm-dd
  price: number | null
  store: string
  warrantyMonths: number
  /** The owner said there is none, so the timeline stops asking. */
  noWarranty: boolean
  location: string
  status: Status
  /** Who has it, or who it went to. '' is the owner. */
  person: string
  /** When it was lent or left: yyyy-mm-dd or ''. */
  statusDate: string
  salePrice: number | null
  notes: string
  attachments: Attachment[]
  createdAt: number
  /** Where it was dragged to on its board. 0 hangs it in the order it was added. */
  pos: number
}

export type Draft = Omit<Item, 'id' | 'tag' | 'createdAt'> & Partial<Pick<Item, 'id' | 'tag' | 'createdAt'>>

export interface Data {
  items: Item[]
  nextTag: number
}
