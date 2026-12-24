// The HTTP side of protocol.ts.
import type { ChangesResponse, PushRequest, PushResponse } from './protocol'

export class ApiError extends Error {
  /** 0 when no usable answer came back. */
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function createApi(fetcher: typeof fetch = (input, init) => fetch(input, init)) {
  async function send(path: string, init: RequestInit = {}, allow404 = false): Promise<Response> {
    let res: Response
    try {
      res = await fetcher(path, { ...init, signal: AbortSignal.timeout(60_000) })
    } catch {
      throw new ApiError(0, 'Could not reach the server. Your changes are saved in this browser and will sync later.')
    }
    if (res.ok || (allow404 && res.status === 404)) return res
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null
    throw new ApiError(res.status, typeof body?.error === 'string' ? body.error : `The server answered with error ${res.status}. Try again later.`)
  }

  async function json<T extends { serverId: string; seq: number; items: unknown[] }>(path: string, init?: RequestInit): Promise<T> {
    const res = await send(path, init)
    const body = (await res.json().catch(() => null)) as T | null
    if (!body || typeof body.serverId !== 'string' || typeof body.seq !== 'number' || !Array.isArray(body.items)) {
      throw new ApiError(0, 'The server sent an answer Bencho cannot read.')
    }
    return body
  }

  const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

  return {
    /** How to sign in, or 'none' for anything but a real answer: a static host may return index.html here. */
    async health(): Promise<'password' | 'proxy' | 'none'> {
      try {
        const body = (await (await send('/api/health')).json()) as { ok?: unknown; proxy?: unknown }
        if (body.ok !== true) return 'none'
        return body.proxy === true ? 'proxy' : 'password'
      } catch {
        return 'none'
      }
    },
    /** True only for a real answer, as in health. */
    async signedIn(): Promise<boolean> {
      try {
        return ((await (await send('/api/session')).json()) as { ok?: unknown }).ok === true
      } catch {
        return false
      }
    },
    async login(password: string) {
      await send('/api/login', post({ password }))
    },
    async logout() {
      await send('/api/logout', { method: 'POST' })
    },
    changes: (since: number) => json<ChangesResponse>(`/api/changes?since=${since}`),
    push: (body: PushRequest) => json<PushResponse>('/api/push', post(body)),
    async hasBlob(hash: string) {
      return (await send(`/api/blobs/${hash}`, { method: 'HEAD' }, true)).status !== 404
    },
    async putBlob(hash: string, bytes: Uint8Array<ArrayBuffer>) {
      await send(`/api/blobs/${hash}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes.buffer })
    },
    async getBlob(hash: string) {
      return new Uint8Array(await (await send(`/api/blobs/${encodeURIComponent(hash)}`)).arrayBuffer())
    },
  }
}

export type Api = ReturnType<typeof createApi>
