// Checks every input against the wire contract. Anything unexpected is a 400.
import { ART_KEYS, CATEGORY_NAMES, MAX_BLOB_BYTES, MAX_OPS, STATUS_NAMES, USE_NAMES } from '../../app/src/sync/protocol.ts'
import type { AgentCreate, ItemFields, Op, WireAttachment } from '../../app/src/sync/protocol.ts'
import { bad } from './errors.ts'

type Check<T> = (value: unknown, where: string) => T

export const HASH = /^[0-9a-f]{64}$/

function object(value: unknown, where: string, allowed: readonly string[]): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw bad(`${where} must be an object.`)
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw bad(`${where} has an unknown field.`)
  }
  return value as Record<string, unknown>
}

const text =
  (max: number, min = 0): Check<string> =>
  (value, where) => {
    if (typeof value !== 'string' || value.length > max || value.trim().length < min) {
      throw bad(`${where} must be text of ${min} to ${max} characters.`)
    }
    return value
  }

const integer =
  (min: number, max: number): Check<number> =>
  (value, where) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
      throw bad(`${where} must be a whole number from ${min} to ${max}.`)
    }
    return value + 0
  }

const oneOf =
  <T extends string>(values: readonly T[]): Check<T> =>
  (value, where) => {
    if (!values.includes(value as T)) throw bad(`${where} is not one of the allowed values.`)
    return value as T
  }

const date: Check<string> = (value, where) => {
  if (value === '') return value
  // Round-tripping through Date rejects days such as 2026-02-30.
  const time = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== value) throw bad(`${where} must be a date (yyyy-mm-dd) or empty.`)
  return value as string
}

const flag: Check<boolean> = (value, where) => {
  if (typeof value !== 'boolean') throw bad(`${where} must be true or false.`)
  return value
}

const price: Check<number | null> = (value, where) => {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e12) throw bad(`${where} must be a price or null.`)
  return value + 0
}

const id = (value: unknown, where: string): string => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value)) throw bad(`${where} is not a valid id.`)
  return value
}

const attachment = (value: unknown, where: string): WireAttachment => {
  const raw = object(value, where, ['id', 'name', 'type', 'hash', 'size'])
  if (typeof raw.hash !== 'string' || !HASH.test(raw.hash)) throw bad(`${where}.hash must be a lower-case SHA-256.`)
  return {
    id: id(raw.id, `${where}.id`),
    name: text(255)(raw.name, `${where}.name`),
    type: text(100)(raw.type, `${where}.type`),
    hash: raw.hash,
    size: integer(0, MAX_BLOB_BYTES)(raw.size, `${where}.size`),
  }
}

const attachments: Check<WireAttachment[]> = (value, where) => {
  if (!Array.isArray(value) || value.length > 50) throw bad(`${where} must be a list of at most 50 files.`)
  return value.map((v, i) => attachment(v, `${where}[${i}]`))
}

const FIELDS: { [K in keyof ItemFields]: Check<ItemFields[K]> } = {
  name: text(200),
  spec: text(200),
  art: oneOf(ART_KEYS),
  use: oneOf(USE_NAMES),
  category: oneOf(CATEGORY_NAMES),
  brand: text(500),
  model: text(500),
  serial: text(500),
  quantity: integer(1, 1_000_000),
  purchaseDate: date,
  price,
  store: text(500),
  warrantyMonths: integer(0, 1200),
  location: text(500),
  status: oneOf(STATUS_NAMES),
  person: text(500),
  statusDate: date,
  noWarranty: flag,
  salePrice: price,
  notes: text(20_000),
  attachments,
  createdAt: integer(0, 8_640_000_000_000_000),
  pos: integer(0, Number.MAX_SAFE_INTEGER),
}

export const FIELD_NAMES = Object.keys(FIELDS) as (keyof ItemFields)[]

/** Checks the fields that are present. */
function fields(raw: Record<string, unknown>, where: string): Partial<ItemFields> {
  const out: Record<string, unknown> = {}
  for (const name of FIELD_NAMES) {
    if (Object.hasOwn(raw, name)) out[name] = FIELDS[name](raw[name], `${where}.${name}`)
  }
  return out as Partial<ItemFields>
}

function op(value: unknown, where: string): Op {
  const kind = (value as { op?: unknown } | null)?.op
  if (kind === 'delete') {
    const raw = object(value, where, ['op', 'id', 'baseRev'])
    return { op: 'delete', id: id(raw.id, `${where}.id`), baseRev: integer(0, Number.MAX_SAFE_INTEGER)(raw.baseRev, `${where}.baseRev`) }
  }
  if (kind !== 'put') throw bad(`${where}.op must be put or delete.`)
  const raw = object(value, where, ['op', 'id', 'tag', 'fields'])
  return {
    op: 'put',
    id: id(raw.id, `${where}.id`),
    ...(raw.tag === undefined ? {} : { tag: integer(1, 1_000_000_000)(raw.tag, `${where}.tag`) }),
    fields: fields(object(raw.fields, `${where}.fields`, FIELD_NAMES), `${where}.fields`),
  }
}

export function pushRequest(body: unknown): Op[] {
  const { ops } = object(body, 'body', ['ops'])
  if (!Array.isArray(ops) || ops.length > MAX_OPS) throw bad(`ops must be a list of at most ${MAX_OPS}.`)
  return ops.map((v, i) => op(v, `ops[${i}]`))
}

export function loginRequest(body: unknown): string {
  return text(1024, 1)(object(body, 'body', ['password']).password, 'password')
}

const AGENT_FIELDS = FIELD_NAMES.filter((n) => n !== 'attachments' && n !== 'createdAt')

export function agentCreate(body: unknown): AgentCreate {
  const raw = object(body, 'body', [...AGENT_FIELDS, 'allowDuplicate'])
  const given = fields(raw, 'body')
  text(200, 1)(raw.name, 'body.name')
  text(200, 1)(raw.spec, 'body.spec')
  if (given.art === undefined || given.category === undefined) throw bad('art and category are required.')
  if (raw.allowDuplicate !== undefined && typeof raw.allowDuplicate !== 'boolean') throw bad('allowDuplicate must be true or false.')
  return { ...given, allowDuplicate: raw.allowDuplicate === true } as AgentCreate
}
