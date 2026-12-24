import { describe, expect, it } from 'vitest'
import { normalizeItem } from './item'
import { holding, isGone, people, samePerson } from './holding'
import type { Item } from './types'

const item = (over: Partial<Item> = {}): Item => ({ ...normalizeItem({ id: 'a', tag: 1, name: 'Watch' }), ...over })

describe('item status', () => {
  it('reads an item saved before status as owned, with nobody named', () => {
    expect(normalizeItem({ id: 'a', tag: 1, name: 'Watch' })).toMatchObject({ status: 'owned', person: '', statusDate: '', salePrice: null })
  })
  it('counts sold, given, lost and binned things as gone, but not lent ones', () => {
    expect((['owned', 'lent', 'given', 'sold', 'lost', 'binned'] as const).filter((status) => isGone(item({ status })))).toEqual(['given', 'sold', 'lost', 'binned'])
  })
  it('says who has a thing', () => {
    expect(holding(item({ person: 'Wife' }))).toBe('With Wife')
    expect(holding(item({ status: 'lent', person: 'Sam' }))).toBe('Lent to Sam')
    expect(holding(item({ status: 'lent' }))).toBe('Lent out')
    expect(holding(item({ status: 'given', person: 'Father' }))).toBe('Given to Father')
    expect(holding(item({ status: 'sold' }))).toBe('Sold')
    expect(holding(item({ status: 'sold', person: 'Sam' }))).toBe('Sold to Sam')
    expect(holding(item())).toBe('')
  })
  it('lists each person once among things still owned, whatever the spelling', () => {
    const items = [item({ person: 'Wife' }), item({ person: ' wife ' }), item({ person: 'Father', status: 'lent' }), item({ person: 'Sam', status: 'sold' })]
    expect(people(items)).toEqual(['Father', 'Wife'])
    expect(samePerson(' WIFE', 'wife')).toBe(true)
  })
})
