import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

export const SESSION_SECONDS = 30 * 24 * 60 * 60
export const COOKIE_NAME = 'benchlog_session'

const derive = (password: string, salt: Buffer, length: number, options: ScryptOptions) =>
  new Promise<Buffer>((done, fail) => {
    scrypt(password.normalize('NFC'), salt, length, options, (error, key) => (error ? fail(error) : done(key)))
  })

const options = (N: number, r: number, p: number): ScryptOptions => ({ N, r, p, maxmem: 256 * N * r })

/** `scrypt:N:r:p:salt:key`, base64url. No `$`, so compose env files leave it alone. */
export async function hashPassword(password: string, N = 2 ** 15, r = 8, p = 3): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, 32, options(N, r, p))
  return ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join(':')
}

export function parsePasswordHash(hash: string) {
  const match = /^scrypt:(\d{1,7}):(\d{1,2}):(\d{1,2}):([A-Za-z0-9_-]+):([A-Za-z0-9_-]+)$/.exec(hash)
  if (!match) return undefined
  const [N, r, p] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const salt = Buffer.from(match[4]!, 'base64url')
  const key = Buffer.from(match[5]!, 'base64url')
  const powerOfTwo = (N & (N - 1)) === 0
  if (!powerOfTwo || N < 2 ** 14 || N > 2 ** 20 || r < 8 || r > 32 || p < 1 || p > 16) return undefined
  if (salt.length < 16 || key.length < 32 || key.length > 64) return undefined
  return { N, r, p, salt, key }
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const parsed = parsePasswordHash(hash)
  if (!parsed) return false
  const key = await derive(password, parsed.salt, parsed.key.length, options(parsed.N, parsed.r, parsed.p))
  return timingSafeEqual(key, parsed.key)
}

export const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

export const newAgentToken = () => randomBytes(32).toString('base64url')

export function verifyAgentToken(token: string, hash: string): boolean {
  return timingSafeEqual(Buffer.from(sha256(token), 'hex'), Buffer.from(hash, 'hex'))
}

/** The password hash is part of the key, so changing the password ends every session. */
export function sessionKey(secret: string, passwordHash: string): Buffer {
  return createHmac('sha256', secret).update(passwordHash).digest()
}

const sign = (key: Buffer, expires: string) => createHmac('sha256', key).update(`session:${expires}`).digest('base64url')

export function makeSession(key: Buffer, now: number): string {
  const expires = String(now + SESSION_SECONDS * 1000)
  return `${expires}.${sign(key, expires)}`
}

export function hasSession(key: Buffer, cookieHeader: string | undefined, now: number): boolean {
  for (const part of (cookieHeader ?? '').split(';')) {
    const at = part.indexOf('=')
    if (at < 0 || part.slice(0, at).trim() !== COOKIE_NAME) continue
    const [expires = '', signature = '', ...rest] = part.slice(at + 1).trim().split('.')
    if (rest.length || !/^\d{1,16}$/.test(expires)) continue
    const given = Buffer.from(signature)
    const wanted = Buffer.from(sign(key, expires))
    if (given.length === wanted.length && timingSafeEqual(given, wanted) && Number(expires) > now) return true
  }
  return false
}

export function sessionCookie(value: string, maxAge: number, insecure: boolean): string {
  return `${COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${insecure ? '' : '; Secure'}`
}

/** Counts attempts per key in a fixed window. A success clears the key. */
export function attemptLimiter(now: () => number, max = 10, windowMs = 15 * 60 * 1000) {
  const seen = new Map<string, { count: number; until: number }>()
  return {
    /** Counts one attempt. Returns 0 when it may go ahead, else the seconds to wait. */
    take(key: string): number {
      const time = now()
      if (seen.size > 1000) for (const [k, v] of seen) if (v.until <= time) seen.delete(k)
      let entry = seen.get(key)
      if (!entry || entry.until <= time) seen.set(key, (entry = { count: 0, until: time + windowMs }))
      if (entry.count >= max) return Math.ceil((entry.until - time) / 1000)
      entry.count++
      return 0
    },
    clear(key: string) {
      seen.delete(key)
    },
  }
}
