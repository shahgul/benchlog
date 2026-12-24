// Shared by the tests.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after } from 'node:test'
import type { ItemFields, Op } from '../../app/src/sync/protocol.ts'
import { buildApp } from './app.ts'
import { hashPassword, sha256 } from './auth.ts'
import type { Config } from './config.ts'

export const PASSWORD = 'correct horse battery'
export const TOKEN = 'test-agent-token-0123456789abcdefghijklmnop'
const passwordHash = await hashPassword(PASSWORD, 2 ** 14, 8, 1)

const dirs: string[] = []
const apps: { close(): PromiseLike<unknown> }[] = []

// One hook, so that every database is closed before its folder goes: Windows locks open files.
after(async () => {
  for (const app of apps) await app.close()
  for (const dir of dirs) await rm(dir, { recursive: true, force: true, maxRetries: 5 })
})

export async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'benchlog-test-'))
  dirs.push(dir)
  return dir
}

export async function setup(overrides: Partial<Config> = {}) {
  const clock = { time: Date.parse('2026-12-24T00:00:00Z') }
  const lines: string[] = []
  const config: Config = {
    dataDir: overrides.dataDir ?? (await tempDir()),
    passwordHash,
    sessionSecret: 'a-test-session-secret-0123456789-abcdef',
    agentTokenHash: sha256(TOKEN),
    insecureCookie: false,
    port: 0,
    host: '127.0.0.1',
    ...overrides,
  }
  const app = await buildApp(config, { now: () => clock.time, log: (line) => lines.push(line) })
  apps.push(app)
  return { app, clock, lines, config }
}

export type App = Awaited<ReturnType<typeof buildApp>>

export const login = (app: App, password = PASSWORD) => app.inject({ method: 'POST', url: '/api/login', payload: { password } })

export async function signedIn(overrides: Partial<Config> = {}) {
  const context = await setup(overrides)
  const reply = await login(context.app)
  const cookie = String(reply.headers['set-cookie']).split(';')[0]!
  const headers = { cookie }
  const push = (ops: unknown) => context.app.inject({ method: 'POST', url: '/api/push', headers, payload: { ops } as object })
  const changes = async (since = 0) => (await context.app.inject({ url: `/api/changes?since=${since}`, headers })).json()
  return { ...context, cookie, headers, push, changes }
}

export const fields = (over: Partial<ItemFields> = {}): ItemFields => ({
  name: 'Work laptop',
  spec: '32 GB',
  art: 'laptop',
  use: 'use',
  category: 'Laptop',
  brand: '',
  model: '',
  serial: '',
  quantity: 1,
  purchaseDate: '2026-01-31',
  price: 1234.5,
  store: '',
  warrantyMonths: 12,
  pos: 0,
  location: 'Desk',
  status: 'owned',
  person: '',
  statusDate: '',
  noWarranty: false,
  salePrice: null,
  notes: '',
  attachments: [],
  createdAt: 1,
  ...over,
})

export const put = (id: string, over: Partial<ItemFields> = {}, tag?: number): Op => ({
  op: 'put',
  id,
  ...(tag === undefined ? {} : { tag }),
  fields: fields(over),
})
