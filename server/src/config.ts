import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parsePasswordHash } from './auth.ts'

export interface Config {
  dataDir: string
  /** Set: a login proxy signs people in, and only this Remote-User is let in. No password then. */
  owner?: string
  passwordHash: string
  sessionSecret: string
  /** Unset: the agent routes are disabled. */
  agentTokenHash?: string
  staticDir?: string
  origin?: string
  /** Addresses of reverse proxies whose X-Forwarded-For is believed. */
  trustProxy?: string
  insecureCookie: boolean
  port: number
  host: string
}

export class ConfigError extends Error {}

/** Reads the environment. An empty variable counts as unset. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const get = (name: string) => env[name] || undefined
  const need = (name: string) => {
    const value = get(name)
    if (!value) throw new ConfigError(`${name} is required.`)
    return value
  }

  const dataDir = resolve(need('BENCHLOG_DATA'))

  const owner = get('BENCHLOG_OWNER')

  const passwordHash = owner ? '' : need('BENCHLOG_PASSWORD_HASH')
  if (!owner && !parsePasswordHash(passwordHash)) {
    throw new ConfigError('BENCHLOG_PASSWORD_HASH is not a usable scrypt hash. Make one with: node scripts/hash-secret.ts password')
  }

  const sessionSecret = owner ? '' : need('BENCHLOG_SESSION_SECRET')
  if (!owner && (sessionSecret.length < 32 || new Set(sessionSecret).size < 10)) {
    throw new ConfigError('BENCHLOG_SESSION_SECRET is weak: use at least 32 random characters.')
  }

  const agentTokenHash = get('BENCHLOG_AGENT_TOKEN_HASH')?.toLowerCase()
  if (agentTokenHash !== undefined && !/^[0-9a-f]{64}$/.test(agentTokenHash)) {
    throw new ConfigError('BENCHLOG_AGENT_TOKEN_HASH must be 64 hex characters. Make one with: node scripts/hash-secret.ts token')
  }

  let staticDir = get('BENCHLOG_STATIC')
  if (staticDir !== undefined) {
    staticDir = resolve(staticDir)
    if (!existsSync(join(staticDir, 'index.html'))) throw new ConfigError('BENCHLOG_STATIC has no index.html. Build the app first.')
  }

  let origin = get('BENCHLOG_ORIGIN')
  if (origin !== undefined) {
    const url = URL.canParse(origin) ? new URL(origin) : undefined
    if (!url || !/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
      throw new ConfigError('BENCHLOG_ORIGIN must be an origin such as https://benchlog.example.com')
    }
    origin = url.origin
  }

  const port = Number(get('PORT') ?? 8787)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new ConfigError('PORT must be a port number.')

  return {
    dataDir,
    owner,
    passwordHash,
    sessionSecret,
    agentTokenHash,
    staticDir,
    origin,
    trustProxy: get('BENCHLOG_TRUST_PROXY'),
    insecureCookie: get('BENCHLOG_INSECURE_COOKIE') === '1',
    port,
    host: get('HOST') ?? '127.0.0.1',
  }
}
