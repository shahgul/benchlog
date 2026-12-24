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

  it('names what a plain box holds', () => {
    const box = (name: string, spec = '') => ({ art: 'box' as const, name, spec, brand: '', model: '' })
    expect(kindKey(box('V-Guard geyser', '15 L storage'))).toBe('geyser')
    expect(drawing(box('V-Guard Zio geyser', '3 L instant'))).toBe('geyser-instant')
    expect(drawing(box('V-Guard geyser', '15 L storage'))).toBe('geyser')
    expect(kindKey(box('Panasonic AC'))).toBe('ac')
    expect(kindKey(box('Dyson Airstrait', 'Hair straightener'))).toBe('straightener')
    expect(kindKey(box('AA rechargeables'))).toBe('battery')
    expect(kindKey(box('Desk lamp'))).toBe('box')
  })

  it('draws a gaming laptop and a keypad phone apart', () => {
    const of = (art: 'laptop' | 'phone', name: string) => drawing({ art, name, brand: '', model: '' })
    expect(of('laptop', 'Acer Predator')).toBe('laptop-gaming')
    expect(of('laptop', 'Acer Extensa')).toBe('laptop')
    expect(of('phone', 'Nokia 130 Music')).toBe('phone-keypad')
  })
})
