import { describe, expect, it } from 'vitest'
import { drawing, guessArt, kindKey } from './drawing'

const item = (art: 'phone' | 'tablet' | 'monitor', name: string, brand = '') => ({ art, name, brand, model: '' })

describe('drawing', () => {
  it('tells makes of phone and tablet apart', () => {
    expect(drawing(item('phone', 'iPhone 15'))).toBe('phone-iphone')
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

  it('gives each phone and pair of earbuds the owner has its own body', () => {
    const of = (art: 'phone' | 'earbuds', name: string, spec = '') => drawing({ art, name, spec, brand: '', model: '' })
    expect(of('phone', 'iPhone 15 Pro')).toBe('phone-apple')
    expect(of('phone', 'Motorola Edge 50 Pro')).toBe('phone-moto-edge')
    expect(of('phone', 'Moto g54 5G')).toBe('phone-moto-g')
    expect(of('phone', 'Realme 3 Pro')).toBe('phone-realme')
    expect(of('phone', 'LG G8X')).toBe('phone-lg')
    expect(of('phone', 'Nokia 130 Music', 'Purple')).toBe('phone-keypad-purple')
    expect(of('earbuds', 'Galaxy Buds2')).toBe('earbuds-samsung')
    expect(of('earbuds', 'AirPods Pro')).toBe('earbuds-apple')
    expect(of('earbuds', 'boAt Airdopes 131')).toBe('earbuds')
  })

  it('tells a zoom from a prime, and one maker from another', () => {
    const of = (name: string) => drawing({ art: 'lens', name, brand: '', model: '' })
    expect(of('Tamron 28-75mm')).toBe('lens-zoom-tamron')
    expect(of('Sigma 35mm F1.4')).toBe('lens-prime-sigma')
    expect(of('Sony FE 50mm')).toBe('lens-prime')
    expect(of('Kit lens')).toBe('lens')
  })

  it('draws a multi-head cable with its adapters', () => {
    const of = (name: string) => drawing({ art: 'usbcable', name, brand: '', model: '' })
    expect(of('SURGE 4-in-1 Cable')).toBe('usbcable-multi')
    expect(of('POP Magnetic Cable')).toBe('usbcable')
  })

  it('guesses the drawing from a typed name, and says when it cannot', () => {
    expect(guessArt('Dyson hair straightener')).toBe('straightener')
    expect(guessArt('iPhone cable')).toBe('usbcable')
    expect(guessArt('iPhone 16')).toBe('phone')
    expect(guessArt('Sigma 35mm F1.4')).toBe('lens')
    expect(guessArt('LG washing machine')).toBe('washer')
    expect(guessArt('Desk lamp')).toBeNull()
  })
})
