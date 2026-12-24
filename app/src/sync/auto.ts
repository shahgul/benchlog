// When sync starts by itself, and how an open page notices changes.
import type { Api } from './api'
import { isOn, type SyncState } from './merge'

/** True when sync is off but nobody asked for that and nothing is waiting for an answer. */
export const mayConnect = (s: SyncState) => !s.stopped && !isOn(s) && (s.signedOut || s.signedInOnce)

/** For a signed-in visitor. A browser that already holds items still has to agree to the first upload. */
export function connect(s: SyncState, itemCount: number): SyncState {
  if (!mayConnect(s)) return s
  return { ...s, signedOut: false, signedInOnce: s.signedInOnce || itemCount === 0 }
}

/** The person turned sync off, or replaced the list: it stays off until they turn it on. */
export const turnedOff = (s: SyncState): SyncState => ({ ...s, signedOut: true, stopped: true })

/** Asks only whether the server has moved, so an idle page writes nothing. */
export async function hasNews(api: Api, s: SyncState): Promise<boolean> {
  const { serverId, seq } = await api.changes(s.seq)
  return serverId !== s.serverId || seq !== s.seq
}
