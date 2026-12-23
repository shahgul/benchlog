#!/usr/bin/env node
// Search and add Benchlog items as an agent. No dependencies.
//   BENCHLOG_URL and BENCHLOG_AGENT_TOKEN come from the environment, never from argv.
//   node add-item.mjs search <text>
//   node add-item.mjs add <file.json | ->
// Exit codes: 0 done, 1 error, 2 possible duplicate (nothing was added).
import { readFile } from 'node:fs/promises'

const USAGE = 'Usage: add-item.mjs search <text> | add <file.json | ->'
const TIMEOUT_MS = 20_000
const token = (process.env.BENCHLOG_AGENT_TOKEN ?? '').trim()

/** Everything printed passes through here, so a server that echoes the token cannot leak it. */
const scrub = (text) => (token ? String(text).replaceAll(token, '[token]') : String(text))
const print = (value) => process.stdout.write(`${scrub(JSON.stringify(value, null, 2))}\n`)

class Failure extends Error {}

function baseUrl() {
  const raw = (process.env.BENCHLOG_URL ?? '').trim()
  if (!raw) throw new Failure('BENCHLOG_URL is not set.')
  if (!token) throw new Failure('BENCHLOG_AGENT_TOKEN is not set.')
  if (!/^[\x21-\x7e]+$/.test(token)) throw new Failure('BENCHLOG_AGENT_TOKEN has characters a token cannot have. Set it again.')
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Failure('BENCHLOG_URL is not a valid URL.')
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
    throw new Failure('BENCHLOG_URL must use https (http is allowed only for localhost or 127.0.0.1).')
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Failure('BENCHLOG_URL must be a plain address, without a login, query or fragment.')
  }
  return url.href.replace(/\/+$/, '')
}

async function call(path, init = {}) {
  const url = `${baseUrl()}${path}`
  let response, text
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}`, accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    text = await response.text()
  } catch (error) {
    const why = error.name === 'TimeoutError' ? 'timed out' : (error.cause?.code ?? error.message)
    const after = init.method === 'POST' ? ' The item may or may not have been added: search before trying again.' : ''
    throw new Failure(`Cannot reach Benchlog (${why}).${after}`)
  }
  if (response.status >= 300 && response.status < 400) {
    throw new Failure(`Benchlog answered with a redirect (${response.status}). Check BENCHLOG_URL; a login gate may be in front of /api/agent.`)
  }
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = undefined
  }
  return { status: response.status, body }
}

function refuse({ status, body }) {
  const hint = status === 401 || status === 403 ? ' Check BENCHLOG_AGENT_TOKEN.' : ''
  const why = typeof body?.error === 'string' ? body.error : 'unexpected response'
  return new Failure(`Benchlog refused the request (${status}): ${why}.${hint}`)
}

async function search(text) {
  const reply = await call(`/api/agent/items?q=${encodeURIComponent(text)}`)
  if (reply.status !== 200 || !Array.isArray(reply.body?.items)) throw refuse(reply)
  print(reply.body.items)
}

async function readInput(source) {
  if (source !== '-') {
    try {
      return await readFile(source, 'utf8')
    } catch (error) {
      throw new Failure(`Cannot read ${source} (${error.code ?? error.message}).`)
    }
  }
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

async function add(source) {
  const input = await readInput(source)
  let item
  try {
    item = JSON.parse(input.replace(/^\uFEFF/, ''))
  } catch {
    throw new Failure('The item is not valid JSON.')
  }
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Failure('The item must be one JSON object.')
  const reply = await call('/api/agent/items', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(item),
  })
  if (reply.status === 409 && Array.isArray(reply.body?.matches)) {
    print(reply.body.matches)
    process.stderr.write(
      'Not added: these items have the same serial, or the same brand and model.\n' +
        'Show them to the owner. Only if the owner confirms this is another unit, rerun with "allowDuplicate": true.\n',
    )
    process.exitCode = 2
    return
  }
  if (reply.status !== 201 || !reply.body) throw refuse(reply)
  print(reply.body)
}

try {
  const [command, ...rest] = process.argv.slice(2)
  if (command === 'search' && rest.join(' ').trim()) await search(rest.join(' ').trim())
  else if (command === 'add' && rest.length === 1) await add(rest[0])
  else throw new Failure(USAGE)
} catch (error) {
  process.stderr.write(`${scrub(error instanceof Failure ? error.message : `Unexpected error: ${error.message}`)}\n`)
  process.exitCode = 1
}
