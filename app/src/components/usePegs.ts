import { useEffect, useRef } from 'react'

type Acts = {
  /** Held still and let go. */
  peek: (peg: string) => void
  /** Dragged onto another peg of the same board. */
  move: (peg: string, onto: string) => void
}

/** A finger must rest this long before a drawing comes off its hook, so a swipe still scrolls. */
const HOLD = 260
/** A mouse drags at once; resting this long lifts too. */
const MOUSE_HOLD = 450
const SLOP = 9

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Hold a drawing to take it off its hook: it swings after the pointer and hangs where it is dropped. */
export function usePegs(acts: Acts) {
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef(acts)
  useEffect(() => {
    latest.current = acts
  })

  // the list mounts only once there is something to hang, so look for it on every render
  useEffect(() => {
    const board = root.current
    if (!board) return

    let el: HTMLElement | null = null
    let lifted = false
    let dragged = false
    let touch = false
    let timer = 0
    let frame = 0
    let pointer = -1
    let start = { x: 0, y: 0, scroll: 0 }
    let at = { x: 0, y: 0 }
    let target: HTMLElement | null = null
    let swallow = false
    let angle = 0
    let spin = 0
    let lastX = 0

    const aim = (next: HTMLElement | null) => {
      target?.classList.remove('drop')
      target = next
      target?.classList.add('drop')
    }

    /** The peg under the pointer that the held one could take the place of. */
    const under = () =>
      document
        .elementsFromPoint(at.x, at.y)
        .map((e) => e.closest<HTMLElement>('[data-peg]'))
        .find((e) => e && e !== el && e.dataset.row === el!.dataset.row) ?? null

    const tick = () => {
      if (!el) return
      // near the top or bottom edge the page comes along
      const edge = at.y < 90 ? -9 : at.y > innerHeight - 120 ? 9 : 0
      if (edge && dragged) scrollBy(0, edge)
      el.style.translate = `${at.x - start.x}px ${at.y - start.y + scrollY - start.scroll}px`
      if (!still()) {
        // a pendulum: the drawing trails the way it is pulled, then settles
        const pull = Math.max(-22, Math.min(22, (at.x - lastX) * 1.6))
        spin = (spin + (pull - angle) * 0.14) * 0.86
        angle += spin
        el.style.setProperty('--swing', `${angle.toFixed(2)}deg`)
      }
      lastX = at.x
      const next = dragged ? under() : null
      if (next !== target) aim(next)
      frame = requestAnimationFrame(tick)
    }

    const lift = () => {
      if (!el) return
      clearTimeout(timer)
      lifted = true
      lastX = at.x
      el.classList.remove('settling')
      el.classList.add('lifted')
      if (touch) navigator.vibrate?.(10)
      frame = requestAnimationFrame(tick)
    }

    const release = () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onEscape)
      aim(null)
      const was = el
      if (was && lifted) {
        was.classList.remove('lifted')
        was.classList.add('settling')
        was.style.translate = ''
        was.style.removeProperty('--swing')
        setTimeout(() => was.classList.remove('settling'), 600)
      }
      el = null
      lifted = dragged = false
      angle = spin = 0
      pointer = -1
    }

    /** The click that follows a hold or a drag must not open anything. */
    const quiet = () => {
      swallow = true
      setTimeout(() => (swallow = false), 400)
    }

    function onMove(e: PointerEvent) {
      if (e.pointerId !== pointer) return
      at = { x: e.clientX, y: e.clientY }
      const far = Math.hypot(at.x - start.x, at.y - start.y) > SLOP
      if (!far) return
      if (lifted) dragged = true
      else if (touch) release() // it is a scroll
      else {
        dragged = true
        lift()
      }
    }

    function onUp(e: PointerEvent) {
      if (e.pointerId !== pointer) return
      if (!lifted) return release()
      const peg = el!.dataset.peg!
      const moved = dragged
      // asked again here: a quick flick can end before the next frame has looked
      at = { x: e.clientX, y: e.clientY }
      const onto = moved ? under()?.dataset.peg : undefined
      // a folder held still simply opens
      const stage = !moved ? el!.querySelector<HTMLElement>('.folder-stage') : null
      release()
      stage?.click()
      quiet()
      if (moved) {
        if (onto) latest.current.move(peg, onto)
      } else if (!stage) latest.current.peek(peg)
    }

    function onCancel(e: PointerEvent) {
      if (e.pointerId === pointer) release()
    }

    function onEscape(e: KeyboardEvent) {
      if (e.key !== 'Escape' || !lifted) return
      release()
      quiet()
    }

    const onDown = (e: PointerEvent) => {
      swallow = false
      if (el || e.button > 0 || !e.isPrimary) return
      const peg = (e.target as Element).closest<HTMLElement>('[data-peg]')
      // a paper fanned out of a folder is its own thing to press
      if (!peg || (e.target as Element).closest('[data-folder-item]')) return
      el = peg
      touch = e.pointerType !== 'mouse'
      pointer = e.pointerId
      start = { x: e.clientX, y: e.clientY, scroll: scrollY }
      at = { x: e.clientX, y: e.clientY }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onCancel)
      window.addEventListener('keydown', onEscape)
      timer = window.setTimeout(lift, touch ? HOLD : MOUSE_HOLD)
    }

    const onClick = (e: MouseEvent) => {
      if (!swallow) return
      swallow = false
      e.preventDefault()
      e.stopPropagation()
    }
    const onTouchMove = (e: TouchEvent) => {
      if (lifted) e.preventDefault()
    }
    // a held finger must not bring up the browser's link menu; a right click still does
    const onMenu = (e: Event) => {
      if (el && touch) e.preventDefault()
    }
    const onDragStart = (e: Event) => e.preventDefault()
    // the keyboard's way to the same card
    const onKey = (e: KeyboardEvent) => {
      const peg = (e.target as Element).closest<HTMLElement>('a[data-peg]')
      if (e.key !== ' ' || !peg) return
      e.preventDefault()
      latest.current.peek(peg.dataset.peg!)
    }

    board.addEventListener('pointerdown', onDown)
    board.addEventListener('click', onClick, true)
    board.addEventListener('touchmove', onTouchMove, { passive: false })
    board.addEventListener('contextmenu', onMenu)
    board.addEventListener('dragstart', onDragStart)
    board.addEventListener('keydown', onKey)
    return () => {
      release()
      board.removeEventListener('pointerdown', onDown)
      board.removeEventListener('click', onClick, true)
      board.removeEventListener('touchmove', onTouchMove)
      board.removeEventListener('contextmenu', onMenu)
      board.removeEventListener('dragstart', onDragStart)
      board.removeEventListener('keydown', onKey)
    }
  })

  return root
}

/** Lets everything on the boards slide from where it was to where the change puts it. */
export function glide(change: () => void) {
  const where = () => new Map([...document.querySelectorAll<HTMLElement>('[data-peg]')].map((e) => [e.dataset.peg!, { e, box: e.getBoundingClientRect() }]))
  if (still()) return change()
  const before = where()
  change()
  for (const [peg, { e, box }] of where()) {
    const old = before.get(peg)
    if (!old) continue
    const x = old.box.left - box.left
    const y = old.box.top - box.top
    if (x || y) e.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.3, 1.2, 0.4, 1)' })
  }
}
