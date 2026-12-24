import type { ArtKey } from './art/stickers'
import type { Category } from './types'

export const GROUPS = [
  ['computers', 'Computers'],
  ['screens', 'Screens and desk'],
  ['parts', 'PC parts'],
  ['cameras', 'Cameras and audio'],
  ['power', 'Power and cables'],
  ['home', 'Home appliances'],
] as const

export type Group = (typeof GROUPS)[number][0]

export interface Kind {
  label: string
  group: Group
  /** Columns of the board's six that the drawing hangs across. */
  span: 2 | 3 | 4
  category: Category
}

const kind = (label: string, group: Group, span: Kind['span'], category: Category): Kind => ({ label, group, span, category })

/** One entry per drawing. The drawing decides the board, the width and the category. */
export const KINDS: Record<ArtKey, Kind> = {
  laptop: kind('Laptop', 'computers', 4, 'Laptop'),
  phone: kind('Phone', 'computers', 2, 'Phone'),
  tablet: kind('Tablet', 'computers', 3, 'Tablet'),
  server: kind('Mini server', 'computers', 3, 'Other'),
  monitor: kind('Monitor', 'screens', 4, 'Monitor'),
  tv: kind('TV', 'screens', 4, 'TV'),
  webcam: kind('Webcam', 'screens', 2, 'Camera'),
  keyboard: kind('Keyboard', 'screens', 4, 'Other'),
  mouse: kind('Mouse', 'screens', 2, 'Other'),
  gpu: kind('Graphics card', 'parts', 4, 'PC part'),
  cpu: kind('Processor', 'parts', 2, 'PC part'),
  motherboard: kind('Motherboard', 'parts', 3, 'PC part'),
  cooler: kind('Cooler', 'parts', 3, 'PC part'),
  ram: kind('Memory', 'parts', 4, 'PC part'),
  ssd: kind('SSD', 'parts', 2, 'Storage'),
  psu: kind('Power supply', 'parts', 3, 'PC part'),
  hdd: kind('Hard drive', 'parts', 3, 'Storage'),
  camera: kind('Camera', 'cameras', 3, 'Camera'),
  lens: kind('Lens', 'cameras', 3, 'Camera'),
  headphones: kind('Headphones', 'cameras', 3, 'Audio'),
  mic: kind('Microphone', 'cameras', 3, 'Audio'),
  earbuds: kind('Earbuds', 'cameras', 2, 'Audio'),
  speaker: kind('Speaker', 'cameras', 4, 'Audio'),
  ups: kind('UPS', 'power', 3, 'Other'),
  usbcable: kind('USB-C cable', 'power', 3, 'Cable'),
  dpcable: kind('Display cable', 'power', 2, 'Cable'),
  charger: kind('Charger', 'power', 2, 'Charger'),
  powerbank: kind('Power bank', 'power', 2, 'Charger'),
  watch: kind('Watch', 'computers', 2, 'Other'),
  gamepad: kind('Controller', 'screens', 3, 'Other'),
  battery: kind('Battery', 'power', 2, 'Charger'),
  geyser: kind('Geyser', 'home', 2, 'Other'),
  fan: kind('Fan', 'home', 2, 'Other'),
  ac: kind('Air conditioner', 'home', 4, 'Other'),
  fridge: kind('Fridge', 'home', 2, 'Other'),
  washer: kind('Washing machine', 'home', 3, 'Other'),
  purifier: kind('Air purifier', 'home', 2, 'Other'),
  vacuum: kind('Vacuum cleaner', 'home', 3, 'Other'),
  eggboiler: kind('Egg boiler', 'home', 2, 'Other'),
  straightener: kind('Hair straightener', 'home', 3, 'Other'),
  curler: kind('Hair curler', 'home', 3, 'Other'),
  trimmer: kind('Trimmer', 'home', 2, 'Other'),
  glucometer: kind('Glucometer', 'home', 2, 'Other'),
  box: kind('Something else', 'screens', 2, 'Other'),
}

/** Drawing for an item that has none, such as one saved before the tool board. */
export const ART_FOR_CATEGORY: Record<Category, ArtKey> = {
  Laptop: 'laptop',
  Tablet: 'tablet',
  Phone: 'phone',
  Monitor: 'monitor',
  TV: 'tv',
  Camera: 'camera',
  Audio: 'headphones',
  Storage: 'ssd',
  Charger: 'charger',
  Cable: 'usbcable',
  'PC part': 'box',
  Other: 'box',
}
