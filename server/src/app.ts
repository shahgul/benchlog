import { statSync } from 'node:fs'
import { isAbsolute, join, relative, sep } from 'node:path'
import fastifyStatic from '@fastify/static'
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { MAX_BLOB_BYTES } from '../../app/src/sync/protocol.ts'
import { attemptLimiter, hasSession, makeSession, SESSION_SECONDS, sessionCookie, sessionKey, verifyAgentToken, verifyPassword } from './auth.ts'
import { openBlobs } from './blobs.ts'
import type { Config } from './config.ts'
import { bad, HttpError } from './errors.ts'
import { openStore } from './store.ts'
import { agentCreate, loginRequest, pushRequest } from './validate.ts'

declare module 'fastify' {
  interface FastifyContextConfig {
    /** A route without this needs the session cookie. */
    auth?: 'none' | 'agent'
  }
}

export interface Options {
  now?: () => number
  /** Receives one line per request, with no query string, ids or bodies. */
  log?: (line: string) => void
}

const open = { config: { auth: 'none' } } as const
const agent = { config: { auth: 'agent' } } as const

export async function buildApp(config: Config, { now = Date.now, log = () => {} }: Options = {}) {
  const store = openStore(config.dataDir, now)
  const blobs = openBlobs(config.dataDir)
  const key = sessionKey(config.sessionSecret, config.passwordHash)
  const logins = attemptLimiter(now)
  const agents = attemptLimiter(now)

  const app = Fastify({ logger: false, bodyLimit: 64 * 1024, requestTimeout: 120_000, trustProxy: config.trustProxy ?? false })
  app.addHook('onClose', async () => store.close())

  app.removeAllContentTypeParsers()
  const json = app.getDefaultJsonParser('error', 'error')
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body, done) => {
    if (body === '') done(null, undefined)
    else json(request, body as string, done)
  })
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_request, body, done) => done(null, body))

  function limit(limiter: typeof logins, request: FastifyRequest, reply: FastifyReply) {
    const wait = limiter.take(request.ip)
    if (!wait) return
    reply.header('retry-after', wait)
    throw new HttpError(429, 'Too many failed attempts. Try again later.')
  }

  function sameOrigin(request: FastifyRequest): boolean {
    const { origin, host } = request.headers
    if (origin === undefined) return true
    if (config.origin) return origin === config.origin
    return URL.canParse(origin) && new URL(origin).host === host?.toLowerCase()
  }

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-content-type-options', 'nosniff')
    reply.header('x-frame-options', 'DENY')
    reply.header('referrer-policy', 'no-referrer')
    reply.header('cache-control', 'no-store')

    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !sameOrigin(request)) {
      throw new HttpError(403, 'Wrong origin.')
    }
    // No route matched: there is nothing to protect, only a 404 to send.
    if (request.is404) return

    const { auth } = request.routeOptions.config
    if (auth === 'none') return
    if (auth === 'agent') {
      const hash = config.agentTokenHash
      if (!hash) throw new HttpError(404, 'Agent access is disabled.')
      const token = /^Bearer (\S{1,256})$/.exec(request.headers.authorization ?? '')?.[1]
      if (!token) throw new HttpError(401, 'An agent token is required.')
      limit(agents, request, reply)
      if (!verifyAgentToken(token, hash)) throw new HttpError(401, 'Wrong agent token.')
      agents.clear(request.ip)
      return
    }
    const signedIn = config.owner ? request.headers['remote-user'] === config.owner : hasSession(key, request.headers.cookie, now())
    if (!signedIn) throw new HttpError(401, 'Sign in first.')
  })

  app.addHook('onResponse', async (request, reply) => {
    log(`${request.method} ${request.routeOptions.url ?? '(no route)'} ${reply.statusCode} ${Math.round(reply.elapsedTime)}ms`)
  })

  app.setErrorHandler((error: Error & { statusCode?: number; code?: string }, _request, reply) => {
    if (error instanceof HttpError) return reply.code(error.status).send({ error: error.message })
    const status = error.statusCode ?? 500
    if (status === 413) return reply.code(400).send({ error: 'The request is too large.' })
    if (status < 500) return reply.code(status).send({ error: 'The request could not be read.' })
    log(`error ${error.code ?? error.name}\n${error.stack}`)
    return reply.code(500).send({ error: 'Server error.' })
  })

  const notFound = () => {
    throw new HttpError(404, 'Not found.')
  }
  app.setNotFoundHandler(notFound)
  // Without this, unknown API paths would fall through to the app's index.html.
  app.all('/api/*', notFound)

  app.get('/api/health', open, async () => (config.owner ? { ok: true, proxy: true } : { ok: true }))

  app.post('/api/login', { ...open, bodyLimit: 4096 }, async (request, reply) => {
    if (config.owner) notFound()
    const password = loginRequest(request.body)
    // Counted before the slow check, so parallel guesses cannot slip past the limit.
    limit(logins, request, reply)
    if (!(await verifyPassword(password, config.passwordHash))) throw new HttpError(401, 'Wrong password.')
    logins.clear(request.ip)
    reply.header('set-cookie', sessionCookie(makeSession(key, now()), SESSION_SECONDS, config.insecureCookie))
    return reply.code(204).send()
  })

  app.post('/api/logout', async (_request, reply) => {
    reply.header('set-cookie', sessionCookie('', 0, config.insecureCookie))
    return reply.code(204).send()
  })

  app.get('/api/session', async () => ({ ok: true }))

  app.post('/api/push', { bodyLimit: 8 * 1024 * 1024 }, async (request) => store.push('owner', pushRequest(request.body)))

  app.get('/api/changes', async (request) => {
    const { since, ...rest } = request.query as Record<string, unknown>
    if (Object.keys(rest).length || typeof since !== 'string' || !/^\d{1,15}$/.test(since)) {
      throw bad('Use ?since=<seq>, a whole number.')
    }
    return store.changes(Number(since))
  })

  type Blob = { Params: { hash: string } }

  app.put<Blob>('/api/blobs/:hash', { bodyLimit: MAX_BLOB_BYTES }, async (request, reply) => {
    const body = request.body ?? Buffer.alloc(0)
    if (!Buffer.isBuffer(body)) throw bad('Send the bytes as application/octet-stream.')
    await blobs.put(request.params.hash, body)
    return reply.code(204).send()
  })

  function blobHeaders(reply: FastifyReply, hash: string, length: number) {
    reply.header('content-type', 'application/octet-stream')
    reply.header('content-length', length)
    reply.header('content-disposition', `attachment; filename="${hash}"`)
    reply.header('content-security-policy', "default-src 'none'; sandbox")
  }

  app.head<Blob>('/api/blobs/:hash', async (request, reply) => {
    const { length } = await blobs.read(request.params.hash)
    blobHeaders(reply, request.params.hash, length)
    return reply.send()
  })

  app.get<Blob>('/api/blobs/:hash', { exposeHeadRoute: false }, async (request, reply) => {
    const { length, stream } = await blobs.read(request.params.hash)
    blobHeaders(reply, request.params.hash, length)
    return reply.send(stream())
  })

  app.get('/api/agent/items', agent, async (request) => {
    const { q, ...rest } = request.query as Record<string, unknown>
    if (Object.keys(rest).length || typeof q !== 'string' || q.length > 200) throw bad('Use ?q=<text> of at most 200 characters.')
    return { items: store.search(q) }
  })

  app.post('/api/agent/items', agent, async (request, reply) => {
    const result = store.agentAdd(agentCreate(request.body))
    if ('matches' in result) return reply.code(409).send({ error: 'This looks like an item you already have.', ...result })
    return reply.code(201).send(result.created)
  })

  const root = config.staticDir
  if (root) {
    await app.register(fastifyStatic, { root, serve: false })

    /** The URL path of a built file, or index.html: the app uses real URLs. */
    const fileFor = (url: string) => {
      try {
        const path = join(root, decodeURIComponent(url.split('?')[0]!))
        const inside = relative(root, path)
        const hidden = inside.split(sep).some((part) => part.startsWith('.'))
        if (!hidden && !isAbsolute(inside) && statSync(path).isFile()) return `/${inside.split(sep).join('/')}`
      } catch {
        // Not a file, or not a path at all.
      }
      return '/index.html'
    }

    app.get('/*', open, (request, reply) => {
      const file = fileFor(request.url)
      // Vite puts a content hash in the names under assets/.
      reply.header('cache-control', file.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
      return reply.sendFile(file, { cacheControl: false })
    })
  }

  return app
}
