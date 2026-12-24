// The wire contract between the app, the server and agents. Both sides import this
// file (Node strips the types), so it must not import anything.

export const CATEGORY_NAMES = ['Laptop', 'Tablet', 'Phone', 'Monitor', 'TV', 'Camera', 'Audio', 'Storage', 'Charger', 'Cable', 'PC part', 'Other'] as const
export const USE_NAMES = ['use', 'carry', 'store', 'build'] as const
export const STATUS_NAMES = ['owned', 'lent', 'given', 'sold', 'lost', 'binned'] as const
/** Keys of the drawings. A test keeps this equal to ART in art/stickers.ts. */
export const ART_KEYS = [
  'laptop', 'phone', 'tablet', 'server', 'monitor', 'tv', 'webcam', 'keyboard', 'mouse', 'gpu', 'cpu', 'motherboard', 'cooler', 'ram', 'ssd',
  'psu', 'hdd', 'camera', 'lens', 'headphones', 'mic', 'earbuds', 'speaker', 'ups', 'usbcable', 'dpcable', 'charger', 'powerbank', 'watch', 'gamepad', 'battery', 'geyser', 'fan', 'ac', 'fridge', 'washer', 'purifier', 'vacuum', 'eggboiler', 'straightener', 'curler', 'trimmer',
  'glucometer', 'box',
] as const

/** An attachment on the wire. The bytes travel separately, addressed by their SHA-256. */
export interface WireAttachment {
  id: string
  name: string
  type: string
  /** Lower-case hex SHA-256 of the decoded bytes. */
  hash: string
  size: number
}

/** The editable fields of an item. Merging is per field, so each is replaced whole. */
export interface ItemFields {
  name: string
  spec: string
  art: (typeof ART_KEYS)[number]
  use: (typeof USE_NAMES)[number]
  category: (typeof CATEGORY_NAMES)[number]
  brand: string
  model: string
  serial: string
  quantity: number
  purchaseDate: string // yyyy-mm-dd or ''
  price: number | null
  store: string
  warrantyMonths: number
  noWarranty: boolean
  location: string
  status: (typeof STATUS_NAMES)[number]
  /** Who has it, or who it went to. '' is the owner. */
  person: string
  /** When it was lent, given, sold, lost or binned: yyyy-mm-dd or ''. */
  statusDate: string
  salePrice: number | null
  notes: string
  attachments: WireAttachment[]
  createdAt: number
  /** Where it was dragged to on its board, or 0. */
  pos: number
}

/** Fields added after items were first stored. Data without them means these. */
export const ADDED_FIELDS = { status: 'owned', person: '', statusDate: '', salePrice: null, noWarranty: false, pos: 0 } satisfies Partial<ItemFields>

export interface WireItem {
  id: string
  /** Assigned by the server and never reused. */
  tag: number
  /** The server sequence number of the last change to this item. */
  rev: number
  deleted: boolean
  fields: ItemFields
}

/**
 * put: create the item when the id is new (all fields required; `tag` is kept if free),
 *      otherwise replace only the fields present. A put to a deleted item revives it:
 *      an edit beats a delete.
 * delete: soft delete, applied only when the item has not changed since baseRev.
 */
export type Op =
  | { op: 'put'; id: string; tag?: number; fields: Partial<ItemFields> }
  | { op: 'delete'; id: string; baseRev: number }

/** POST /api/push */
export interface PushRequest {
  ops: Op[]
}
export interface PushResponse {
  serverId: string
  seq: number
  /** The server's record for each id that was pushed, after applying. */
  items: WireItem[]
}

/** GET /api/changes?since=<seq> — every item whose rev is greater than since, deleted ones included. */
export interface ChangesResponse {
  /** Changes when the server database is new: the client must then start again from 0. */
  serverId: string
  seq: number
  items: WireItem[]
}

/*
 * Other endpoints
 *   GET  /api/health            -> { ok: true }                                  no auth
 *   POST /api/login             { password } -> 204 + session cookie             no auth, rate limited
 *   POST /api/logout            -> 204
 *   GET  /api/session           -> 200 { ok: true } | 401
 *   PUT  /api/blobs/:hash       raw bytes (application/octet-stream) -> 204; rejected if the hash differs
 *   HEAD /api/blobs/:hash       -> 200 | 404
 *   GET  /api/blobs/:hash       -> bytes, always as an attachment download
 *   GET  /api/agent/items?q=    -> { items: AgentItem[] }                        agent token
 *   POST /api/agent/items       AgentCreate -> 201 AgentItem | 409 { matches }   agent token
 * Errors are { error: string } with a 4xx or 5xx status.
 */

export const MAX_BLOB_BYTES = 4 * 1024 * 1024
export const MAX_OPS = 200

export type AgentItem = Pick<ItemFields, 'name' | 'spec' | 'category' | 'brand' | 'model' | 'serial' | 'location' | 'status' | 'person'> & { id: string; tag: number }

export type AgentCreate = Partial<Omit<ItemFields, 'attachments' | 'createdAt'>> & {
  name: string
  spec: string
  art: ItemFields['art']
  category: ItemFields['category']
  /** Add it although the serial, or brand and model, already exist. */
  allowDuplicate?: boolean
}
