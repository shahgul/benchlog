import { describe, expect, it } from 'vitest'
import { normalizeData, normalizeItem } from './item'

const old = { id: 'a', tag: 3, name: 'Work laptop', category: 'Laptop', attachments: [] }

describe('normalizeItem', () => {
  it('gives an item saved before the tool board a drawing, a use and an empty spec', () => {
    expect(normalizeItem(old)).toMatchObject({ art: 'laptop', use: 'use', spec: '', quantity: 1, price: null })
  })
  it('does not treat an inherited property name as a drawing', () => {
    expect(normalizeItem({ ...old, art: 'constructor' }).art).toBe('laptop')
  })
  it('drops attachments that are not data URLs', () => {
    const attachments = [{ id: '1', name: 'x', type: 'application/pdf', data: 'https://example.com/x.pdf' }]
    expect(normalizeItem({ ...old, attachments }).attachments).toEqual([])
  })
})

describe('normalizeData', () => {
  it('never reuses a tag', () => {
    expect(normalizeData({ items: [old], nextTag: 1 }).nextTag).toBe(4)
  })
  it('rejects the whole file when one entry is not an item', () => {
    expect(() => normalizeData({ items: [old, { hello: 1 }] })).toThrow()
  })
})
