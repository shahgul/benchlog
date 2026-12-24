import { describe, expect, it } from 'vitest'
import { ApiError, createApi } from './api'
import { connect, hasNews, mayConnect, turnedOff } from './auto'
import { freshState, isOn, type SyncState } from './merge'

const on: SyncState = { ...freshState(), signedInOnce: true, signedOut: false, serverId: 's1', seq: 5 }
const answering = (body: unknown, status = 200) => createApi(async () => Response.json(body, { status }))

describe('turning sync on by itself', () => {
  it('turns on a new browser that holds nothing', () => {
    expect(mayConnect(freshState())).toBe(true)
    expect(isOn(connect(freshState(), 0))).toBe(true)
  })

  it('asks before uploading what the browser already holds', () => {
    const next = connect(freshState(), 3)
    expect(isOn(next)).toBe(false)
    expect(next).toMatchObject({ signedOut: false, signedInOnce: false })
    expect(mayConnect(next)).toBe(false)
  })

  it('turns a browser back on after an expired sign-in switched it off', () => {
    const stuck: SyncState = { ...on, signedOut: true }
    expect(mayConnect(stuck)).toBe(true)
    expect(connect(stuck, 3)).toEqual(on)
  })

  it('stays off when the person turned it off, imported or erased', () => {
    for (const state of [turnedOff(on), turnedOff(freshState())]) {
      expect(mayConnect(state)).toBe(false)
      expect(connect(state, 0)).toBe(state)
      expect(isOn(state)).toBe(false)
    }
  })

  it('has nothing to do when sync is already on', () => {
    expect(mayConnect(on)).toBe(false)
    expect(connect(on, 1)).toBe(on)
  })
})

describe('looking for changes on an open page', () => {
  const changes = (serverId: string, seq: number) => answering({ serverId, seq, items: [] })

  it('finds none when the server has not moved', async () => {
    expect(await hasNews(changes('s1', 5), on)).toBe(false)
  })

  it('finds new, restored and replaced databases', async () => {
    expect(await hasNews(changes('s1', 6), on)).toBe(true)
    expect(await hasNews(changes('s1', 2), on)).toBe(true)
    expect(await hasNews(changes('s2', 5), on)).toBe(true)
  })

  it('passes on an expired sign-in', async () => {
    await expect(hasNews(answering({ error: 'Sign in' }, 401), on)).rejects.toBeInstanceOf(ApiError)
  })
})

describe('asking whether the visitor is signed in', () => {
  it('is true only for a real answer', async () => {
    expect(await answering({ ok: true }).signedIn()).toBe(true)
    expect(await answering({ error: 'Sign in' }, 401).signedIn()).toBe(false)
    expect(await createApi(async () => new Response('<!doctype html>')).signedIn()).toBe(false)
  })
})
