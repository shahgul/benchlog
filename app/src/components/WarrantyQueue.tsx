import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { drawing } from '../art/drawing'
import { isGone } from '../holding'
import { useStore } from '../store'
import type { Item } from '../types'
import { Sticker } from './Sticker'
import { DateField } from './ui/DateField'

const answered = (i: Item) => i.warrantyMonths > 0 || i.noWarranty

/** One item at a time, one tap each, until everything you own has a warranty or none. */
export function WarrantyQueue() {
  const { data, save } = useStore()
  const still = useReducedMotion()
  const [skipped, setSkipped] = useState<string[]>([])
  const [warn, setWarn] = useState('')
  const mine = data.items.filter((i) => !isGone(i))
  // dated things first, newest first: their cover is the likeliest to still matter
  const open = mine.filter((i) => !answered(i)).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || (b.price ?? 0) - (a.price ?? 0))
  const item = open.find((i) => !skipped.includes(i.id))
  const done = mine.length - open.length
  if (!open.length) return null

  function answer(months: number) {
    if (!item) return
    if (months > 0 && !item.purchaseDate) {
      setWarn(item.id)
      return
    }
    save({ ...item, warrantyMonths: months, noWarranty: months === 0 })
  }

  return (
    <section className="queue b-power" aria-labelledby="q-h">
      <header>
        <h2 id="q-h">Fill in warranties</h2>
        <span className="num" aria-live="polite">
          {done} of {mine.length}
        </span>
      </header>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${(done / mine.length) * 100}%` }} />
      </div>
      {item ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={item.id} className="ask-card" initial={still ? false : { opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={still ? undefined : { opacity: 0, x: -40 }} transition={{ duration: 0.18 }}>
            <Sticker art={drawing(item)} />
            <div>
              <b>{item.name}</b>
              <small>{item.spec}</small>
            </div>
            <div className="when">
              <span id="q-date">Bought on</span>
              <DateField
                labelledBy="q-date"
                value={item.purchaseDate}
                onChange={(purchaseDate) => {
                  setWarn('')
                  save({ ...item, purchaseDate })
                }}
              />
            </div>
            <div className="answers" role="group" aria-label={`Warranty for ${item.name}`}>
              {[12, 24, 60].map((m) => (
                <button key={m} type="button" className="btn" onClick={() => answer(m)}>
                  {m === 12 ? '1 year' : `${m / 12} years`}
                </button>
              ))}
              <button type="button" className="btn" onClick={() => answer(0)}>
                No warranty
              </button>
              <button type="button" className="btn ghost" onClick={() => setSkipped([...skipped, item.id])}>
                Skip
              </button>
            </div>
            {warn === item.id && (
              <p className="error" role="alert">
                Choose when you bought it first, so the end date can be worked out.
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        <p className="ask-card">
          You skipped {open.length}.{' '}
          <button type="button" className="btn" onClick={() => setSkipped([])}>
            Go through them again
          </button>
        </p>
      )}
    </section>
  )
}
