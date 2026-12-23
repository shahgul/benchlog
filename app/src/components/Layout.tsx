import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

const icon = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export function Layout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { error, sync } = useStore()
  const [dark, setDark] = useState(() => document.documentElement.dataset.scheme === 'dark')
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)

  useEffect(() => {
    window.scrollTo(0, 0)
    if (shown.current === pathname) return
    shown.current = pathname
    // A page that focused its own field keeps it.
    if (!main.current?.contains(document.activeElement)) main.current?.focus({ preventScroll: true })
  }, [pathname])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)
      const palette = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if (!palette && !(e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) return
      e.preventDefault()
      if (pathname === '/ask') main.current?.querySelector('input')?.focus()
      else navigate('/ask')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pathname, navigate])

  function toggleLamp() {
    const scheme = dark ? 'light' : 'dark'
    document.documentElement.dataset.scheme = scheme
    setDark(!dark)
    try {
      localStorage.setItem('benchlog-theme', scheme)
    } catch {
      // Storage is blocked: the choice lasts until the page reloads.
    }
  }

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="masthead">
        <div className="wrap">
          <Link to="/" className="logo">
            <svg viewBox="0 0 30 20" aria-hidden="true">
              <rect x="0" y="4" width="10" height="12" rx="3" fill="currentColor" />
              <rect x="9" y="7" width="7" height="2" rx="1" fill="currentColor" />
              <rect x="9" y="11" width="7" height="2" rx="1" fill="currentColor" />
              <rect x="21" y="2" width="9" height="16" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            Benchlog
          </Link>
          <nav className="tabs" aria-label="Main">
            <NavLink to="/" end>
              <svg {...icon} strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <path d="M8 3v5h3V3M14 3v10h3V3" />
              </svg>
              Board
            </NavLink>
            <NavLink to="/places">
              <svg {...icon} strokeWidth="2">
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              Places
            </NavLink>
            <NavLink to="/recent">
              <svg {...icon} strokeWidth="2">
                <path d="M3 8l3-4h12l3 4v12H3zM3 8h18M10 8v5h4V8" />
              </svg>
              Recent
            </NavLink>
            <NavLink to="/timeline">
              <svg {...icon} strokeWidth="2.2">
                <path d="M3 6h11M8 12h13M3 18h8" />
              </svg>
              Timeline
            </NavLink>
            <NavLink to="/items/new">
              <svg {...icon} strokeWidth="2.4">
                <path d="M12 4v16M4 12h16" />
              </svg>
              Add
            </NavLink>
            <NavLink to="/ask">
              <svg {...icon} strokeWidth="2.4">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="M15.5 15.5L21 21" />
              </svg>
              Ask <kbd aria-hidden="true">Ctrl K</kbd>
            </NavLink>
          </nav>
          <button type="button" className="lamp" aria-label="Dark mode" aria-pressed={dark} onClick={toggleLamp}>
            <svg {...icon} strokeWidth="2">
              <path d="M12 2v5M4 15a8 8 0 0 1 16 0z" />
              {!dark && <path d="M12 18v3M6.5 18L5 20.5M17.5 18l1.5 2.5" />}
            </svg>
          </button>
        </div>
      </header>
      <main id="main" className="wrap" ref={main} tabIndex={-1}>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Outlet />
      </main>
      <footer className="wrap foot">
        <Link to="/backup">Sync and backup</Link>
        <span role="status">{sync.error && pathname !== '/backup' && 'Sync has a problem. Open Sync and backup to see it.'}</span>
      </footer>
    </>
  )
}
