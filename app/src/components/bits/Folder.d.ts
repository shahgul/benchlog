import type { CSSProperties, ReactNode } from 'react'

/** Only the props Bencho uses. The source is Folder.jsx. */
interface Props {
  children: ReactNode
  label: string
  color: string
  style?: CSSProperties
  paperColor?: string
  size?: number
  variant?: 'solid' | 'glass' | 'matte'
  theme?: 'light' | 'dark'
  tabPosition?: 'left' | 'center' | 'right'
  draggable?: boolean
  zoomOnClick?: boolean
  intro?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onItemClick?: (entry: unknown, index: number) => void
}

declare const Folder: (props: Props) => ReactNode
export default Folder
