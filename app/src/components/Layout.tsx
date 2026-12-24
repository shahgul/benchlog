import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store'

const icon = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

function Tab({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink to={to} end={to === '/'} viewTransition>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="tab" className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          {children}
        </>
      )}
    </NavLink>
  )
}

export function Layout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { error, sync } = useStore()
  const [dark, setDark] = useState(() => document.documentElement.dataset.scheme === 'dark')
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)

  // before paint, so a view transition captures the new page from its top
  useLayoutEffect(() => {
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
      else navigate('/ask', { viewTransition: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pathname, navigate])

  function toggleLamp(button: HTMLElement) {
    const scheme = dark ? 'light' : 'dark'
    const root = document.documentElement
    const apply = () => {
      root.dataset.scheme = scheme
      flushSync(() => setDark(!dark))
    }
    // the new light spreads out from the lamp
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) apply()
    else {
      const box = button.getBoundingClientRect()
      root.style.setProperty('--lamp-x', `${box.left + box.width / 2}px`)
      root.style.setProperty('--lamp-y', `${box.top + box.height / 2}px`)
      root.classList.add('theming')
      void document.startViewTransition(apply).finished.finally(() => root.classList.remove('theming'))
    }
    try {
      localStorage.setItem('benchlog-theme', scheme)
    } catch {
      // Storage is blocked: the choice lasts until the page reloads.
    }
  }

  const notice = sync.error
    ? 'Sync has a problem. Open Sync and backup to see it.'
    : !sync.state.signedOut && !sync.state.signedInOnce && 'Open Sync and backup to finish turning on sync.'
  const needsSync = Boolean(notice)

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="masthead">
        <div className="wrap">
          <Link to="/" className="logo" viewTransition>
            {/* the socket's outline reaches x = 31, so the box is wider than the shapes */}
            <svg viewBox="-0.5 0 32 20" aria-hidden="true">
              <g className="plug">
                <rect x="0" y="4" width="10" height="12" rx="3" fill="currentColor" />
                <rect x="9" y="7" width="7" height="2" rx="1" fill="currentColor" />
                <rect x="9" y="11" width="7" height="2" rx="1" fill="currentColor" />
              </g>
              <rect x="21" y="2" width="9" height="16" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            Bencho
          </Link>
          <nav className="tabs" aria-label="Main">
            <Tab to="/">
              <svg {...icon} strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <path d="M8 3v5h3V3M14 3v10h3V3" />
              </svg>
              Board
            </Tab>
            <Tab to="/places">
              <svg {...icon} strokeWidth="2">
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              Places
            </Tab>
            <Tab to="/recent">
              <svg {...icon} strokeWidth="2">
                <path d="M3 8l3-4h12l3 4v12H3zM3 8h18M10 8v5h4V8" />
              </svg>
              Recent
            </Tab>
            <Tab to="/timeline">
              <svg {...icon} strokeWidth="2.2">
                <path d="M3 6h11M8 12h13M3 18h8" />
              </svg>
              Timeline
            </Tab>
            <Tab to="/items/new">
              <svg {...icon} strokeWidth="2.4">
                <path d="M12 4v16M4 12h16" />
              </svg>
              Add
            </Tab>
            <Tab to="/ask">
              <svg {...icon} strokeWidth="2.4">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="M15.5 15.5L21 21" />
              </svg>
              Ask <kbd aria-hidden="true">Ctrl K</kbd>
            </Tab>
          </nav>
          <NavLink to="/backup" className={`lamp cloud${needsSync ? ' flag' : ''}`} aria-label={needsSync ? 'Sync and backup, needs attention' : 'Sync and backup'} title="Sync and backup" viewTransition>
            <svg {...icon} strokeWidth="2">
              <path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.1 9.5 4.3 4.3 0 0 0 7 18z" />
              <path d="M9.5 12.5L12 10l2.5 2.5M12 10v5.5" />
            </svg>
          </NavLink>
          <button type="button" className="lamp" aria-label="Dark mode" aria-pressed={dark} onClick={(e) => toggleLamp(e.currentTarget)}>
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
        <span role="status">{pathname !== '/backup' && notice}</span>
      </footer>
    </>
  )
}
