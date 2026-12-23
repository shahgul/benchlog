const stroke = { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const Chevron = ({ up, side }: { up?: boolean; side?: 'left' | 'right' }) => (
  <svg {...stroke}>
    <path d={side === 'left' ? 'M15 6l-6 6 6 6' : side === 'right' ? 'M9 6l6 6-6 6' : up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
  </svg>
)

export const Tick = () => (
  <svg {...stroke}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
