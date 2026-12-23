// Attachments are data URLs in the app and SHA-256 addressed bytes on the wire.
import type { Item } from '../types'
import type { Hashes } from './merge'

/** Filled as files are hashed, so each one is read once per page load. */
const cache = new Map<string, { hash: string; size: number }>()
export const hashes: Hashes = cache

export function toBytes(dataUrl: string): Uint8Array<ArrayBuffer> {
  const comma = dataUrl.indexOf(',')
  const body = dataUrl.slice(comma + 1)
  if (!/;base64$/i.test(dataUrl.slice(0, comma))) return new TextEncoder().encode(decodeURIComponent(body))
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function toDataUrl(bytes: Uint8Array, type: string): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(type) ? type : 'application/octet-stream'
  return `data:${mime};base64,${btoa(binary)}`
}

export async function remember(dataUrl: string): Promise<void> {
  if (cache.has(dataUrl)) return
  const bytes = toBytes(dataUrl)
  cache.set(dataUrl, { hash: await sha256(bytes), size: bytes.length })
}

export async function hashItems(items: Item[]): Promise<void> {
  for (const item of items) for (const a of item.attachments) await remember(a.data)
}

/** The files these items already hold, by hash. */
export function held(items: Item[]): Map<string, string> {
  const found = new Map<string, string>()
  for (const item of items) {
    for (const a of item.attachments) {
      const known = cache.get(a.data)
      if (known) found.set(known.hash, a.data)
    }
  }
  return found
}
