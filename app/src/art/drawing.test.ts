import { describe, expect, it } from 'vitest'
import { drawing, kindKey } from './drawing'

const item = (art: 'phone' | 'tablet' | 'monitor', name: string, brand = '') => ({ art, name, brand, model: '' })

describe('drawing', () => {
  it('tells makes of phone and tablet apart', () => {
    expect(drawing(item('phone', 'iPhone 15'))).toBe('phone-apple')
    expect(drawing(item('phone', '8a', 'Google'))).toBe('phone-pixel')
    expect(drawing(item('phone', 'Galaxy S23'))).toBe('phone-samsung')
    expect(drawing(item('phone', 'Nord 4', 'OnePlus'))).toBe('phone')
    expect(drawing(item('tablet', 'Legion Y700'))).toBe('tablet-gaming')
    expect(drawing(item('tablet', 'iPad Air'))).toBe('tablet-apple')
  })

  it('hangs a TV saved as a monitor as a TV, and leaves monitors alone', () => {
    expect(kindKey(item('monitor', 'Bravia 55', 'Sony'))).toBe('tv')
    expect(kindKey(item('monitor', 'UltraSharp 27', 'Dell'))).toBe('monitor')
  })
})
