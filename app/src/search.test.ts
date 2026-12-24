import { describe, expect, it } from 'vitest'
import { money, day } from './format'
import { answer, boughtIn, spend, type Answer } from './search'
import type { Item } from './types'

const today = new Date(2026, 11, 23)

let tag = 0
const make = (over: Partial<Item>): Item => {
  tag += 1
  return {
    id: over.name ?? String(tag), tag, name: 'Thing', spec: '', art: 'box', use: 'use', category: 'Other',
    brand: '', model: '', serial: '', quantity: 1, purchaseDate: '', price: null, store: '',
    warrantyMonths: 0, noWarranty: false, location: '', status: 'owned', person: '', statusDate: '', salePrice: null, notes: '', attachments: [], createdAt: tag, pos: 0, ...over,
  }
}

const laptop = make({ name: 'Orvane Slate', spec: '14 in, 32 GB', art: 'laptop', category: 'Laptop', model: 'SL14', serial: 'OV-1', purchaseDate: '2025-06-14', price: 124900, store: 'Lumenrow', warrantyMonths: 36, location: 'Desk' })
const lens = make({ name: 'Ilkar 35 mm', spec: 'f/2', art: 'lens', category: 'Camera', purchaseDate: '2025-12-30', price: 46500, store: 'Lumenrow', warrantyMonths: 12, location: 'Dry cabinet' })
const ups = make({ name: 'Voskin Reserve', spec: '1000 VA', art: 'ups', purchaseDate: '2024-04-10', price: 7300, warrantyMonths: 24 })
const charger = make({ name: 'Tindra Cube', spec: '100 W GaN', art: 'charger', category: 'Charger', use: 'carry', purchaseDate: '2026-07-22', price: 4499, warrantyMonths: 18, location: 'Bag' })
const gpu = make({ name: 'Kestrix Vanta', spec: '16 GB', art: 'gpu', category: 'PC part', use: 'build', purchaseDate: '2026-12-06', price: 64500, warrantyMonths: 36 })
const usb = make({ name: 'Tindra Cord', art: 'usbcable', category: 'Cable' })
const dp = make({ name: 'Pellora Link', art: 'dpcable', category: 'Cable', purchaseDate: '2025-03-05' })
const items = [laptop, lens, ups, charger, gpu, usb, dp]

const ask = (q: string, list: Item[] = items) => answer(q, list, today)
const one = (a: Answer) => {
  if (a.kind !== 'one') throw new Error(`expected one item, got ${a.kind}`)
  return a
}
const list = (a: Answer) => {
  if (a.kind !== 'list') throw new Error(`expected a list, got ${a.kind}`)
  return a
}
const names = (a: Answer) => list(a).items.map((i) => i.name)

describe('answer', () => {
  it('suggests the latest dated purchases for an empty question', () => {
    const a = ask('  ')
    if (a.kind !== 'suggest') throw new Error(a.kind)
    expect(a.recent.map((i) => i.name)).toEqual(['Kestrix Vanta', 'Tindra Cube', 'Ilkar 35 mm', 'Orvane Slate'])
  })

  it('tells about a thing without bringing up warranty', () => {
    const a = one(ask('laptop'))
    expect(a.item).toBe(laptop)
    expect(a.headline).toBe('14 in, 32 GB.')
    expect(a.detail).toContain('Desk.')
    expect(a.detail).toContain(money(124900))
    expect(`${a.headline} ${a.detail}`).not.toMatch(/warrant|cover/i)
  })

  it('matches everyday words for a kind', () => {
    expect(one(ask('notebook')).item).toBe(laptop)
  })

  it('answers where', () => {
    expect(one(ask('Where is the charger?')).headline).toBe('Bag.')
  })

  it('answers price', () => {
    expect(one(ask('how much did the lens cost')).headline).toBe(`${money(46500)}.`)
  })

  it('gives each and total price when there are several', () => {
    const a = one(ask('cable price', [make({ name: 'HDMI', art: 'usbcable', price: 100.1, quantity: 3 })]))
    expect(a.headline).toBe(`${money(100.1)} each.`)
    expect(a.detail).toContain(money(300.3))
  })

  it('answers when and from which store something was bought', () => {
    for (const q of ['when did I buy the laptop', 'where did I buy the laptop', 'which store did the laptop come from']) {
      const a = one(ask(q))
      expect(a.headline).toBe(`Bought ${day('2025-06-14')}.`)
      expect(a.detail).toContain('Lumenrow')
    }
  })

  it('still answers the location for "where do I store"', () => {
    expect(one(ask('where do I store the lens')).headline).toBe('Dry cabinet.')
  })

  it('answers serial', () => {
    const a = one(ask('laptop serial number'))
    expect(a.headline).toBe('OV-1.')
    expect(a.detail).toBe('Model SL14.')
  })

  it('says yes to a covered warranty question', () => {
    expect(one(ask('is the laptop under warranty')).headline).toMatch(/^Yes, covered until .*days left\.$/)
  })

  it('says no to an expired warranty question', () => {
    expect(one(ask('is the ups still covered')).headline).toMatch(/^No, it expired on /)
    expect(one(ask('has the ups expired')).headline).toMatch(/^Yes, it expired on /)
  })

  it('lists warranties ending soon', () => {
    expect(names(ask('what warranties end soon'))).toEqual(['Ilkar 35 mm'])
  })

  it('lists expired warranties', () => {
    expect(names(ask('what has expired'))).toEqual(['Voskin Reserve'])
  })

  it('lists things with no warranty recorded', () => {
    expect(names(ask('what has no warranty'))).toEqual(['Tindra Cord', 'Pellora Link'])
    expect(list(ask('what has no warranty')).title).toContain('no warranty recorded')
  })

  it('lists covered things, soonest ending first', () => {
    expect(names(ask('what is covered'))).toEqual(['Ilkar 35 mm', 'Tindra Cube', 'Orvane Slate', 'Kestrix Vanta'])
    expect(list(ask('what is covered')).view).toBe('cover')
  })

  it('lists expired and unrecorded together for out of warranty', () => {
    expect(names(ask('what is out of warranty'))).toEqual(['Voskin Reserve', 'Tindra Cord', 'Pellora Link'])
  })

  it('says how many warranties have no end date because the purchase date is missing', () => {
    const undated = make({ name: 'Undated', warrantyMonths: 12 })
    expect(list(ask('what is covered', [...items, undated])).note).toContain('purchase date')
  })

  it('lists what is for the new build', () => {
    expect(names(ask('What is for the new build?'))).toEqual(['Kestrix Vanta'])
  })

  it('says when nothing is marked for the new build', () => {
    expect(ask('for the new build', [laptop]).kind).toBe('none')
  })

  it('lists PC parts', () => {
    expect(names(ask('my pc parts'))).toEqual(['Kestrix Vanta'])
  })

  it('lists the latest purchases', () => {
    expect(names(ask('What did I buy recently?'))[0]).toBe('Kestrix Vanta')
    expect(names(ask('What did I buy recently?'))).toHaveLength(5)
  })

  it('lists several matches', () => {
    const a = list(ask('cable'))
    expect(a.items).toHaveLength(2)
    expect(a.title).toContain('2 things match')
  })

  it('notes words that matched nothing', () => {
    expect(one(ask('purple laptop')).missed).toEqual(['purple'])
  })

  it('asks for a name when the question has none', () => {
    expect(ask('where is it').kind).toBe('hint')
  })

  it('says when nothing matches', () => {
    const a = ask('toaster')
    if (a.kind !== 'none') throw new Error(a.kind)
    expect(a.title).toContain('toaster')
  })
})

describe('unknown values', () => {
  it('states each one as not recorded', () => {
    expect(one(ask('where is the usb cable')).headline).toMatch(/not recorded/)
    expect(one(ask('usb cable price')).headline).toBe('Price not recorded.')
    expect(one(ask('when did I buy the usb cable')).headline).toBe('Purchase date not recorded.')
    expect(one(ask('when did I buy the usb cable')).detail).toBe('Store not recorded. Price not recorded.')
    expect(one(ask('usb cable serial')).headline).toBe('Serial not recorded.')
    expect(one(ask('usb cable serial')).detail).toBe('Model not recorded.')
    expect(one(ask('usb cable warranty')).headline).toBe('No warranty is recorded for it.')
    expect(one(ask('usb cable')).detail).toContain('Purchase date not recorded.')
  })

  it('does not invent an end date without a purchase date', () => {
    const a = one(ask('speaker warranty', [make({ name: 'Brick', art: 'speaker', warrantyMonths: 12 })]))
    expect(a.headline).toContain('purchase date is not recorded')
  })
})

describe('recent purchases', () => {
  it('keeps one calendar year, newest first, and ignores missing dates', () => {
    expect(boughtIn(items, 2026).map((i) => i.name)).toEqual(['Kestrix Vanta', 'Tindra Cube'])
  })

  it('adds price times quantity in paise and counts unknown prices', () => {
    const list = [make({ price: 0.1 }), make({ price: 0.2 }), make({ price: 19.99, quantity: 3 }), make({})]
    expect(spend(list)).toEqual({ total: 60.27, known: 3, unknown: 1 })
  })
})

describe('who has a thing', () => {
  const watch = make({ name: 'Pulse Watch', spec: '40 mm', person: 'Wife', warrantyMonths: 12, purchaseDate: '2026-08-01' })
  const phone = make({ name: 'Old Slab', art: 'phone', status: 'sold', person: 'Sam', location: 'Desk', warrantyMonths: 36, purchaseDate: '2025-01-01' })

  it('answers where with the person', () => {
    expect(one(ask('where is my pulse watch', [watch]))).toMatchObject({ headline: 'With Wife.' })
  })
  it('says a sold thing is gone, not where it used to be kept', () => {
    expect(one(ask('where is my old slab', [phone]))).toMatchObject({ headline: 'Sold to Sam.' })
  })
  it('lists what a person has', () => {
    expect(ask('what does wife have', [watch, lens])).toMatchObject({ kind: 'one', item: { name: 'Pulse Watch' } })
  })
  it('does not count a sold thing as covered', () => {
    expect(ask('what is under warranty', [watch, phone])).toMatchObject({ kind: 'list', items: [{ name: 'Pulse Watch' }] })
  })
})
