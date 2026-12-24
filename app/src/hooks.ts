import { useEffect, useSyncExternalStore } from 'react'

/** A phone has no room to fan a folder's papers out. */
const roomy = window.matchMedia('(min-width: 760px)')
const onResize = (changed: () => void) => {
  roomy.addEventListener('change', changed)
  return () => roomy.removeEventListener('change', changed)
}
export const useWide = () => useSyncExternalStore(onResize, () => roomy.matches)

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Bencho` : 'Bencho'
  }, [title])
}
