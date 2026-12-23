// The shadcn / 21st.dev select (Radix underneath), dressed for the tool board.
import { Select as Radix } from 'radix-ui'
import type { ReactNode } from 'react'
import { Chevron, Tick } from './icons'

export interface Option {
  value: string
  label: string
  /** a small drawing shown beside the label */
  art?: ReactNode
  disabled?: boolean
}

interface Props {
  value: string
  options: Option[]
  onChange: (value: string) => void
  /** id of the text that names the control */
  labelledBy?: string
  label?: string
  className?: string
}

const art = 'grid h-8 w-11 flex-none place-items-center [&_svg]:max-h-8 [&_svg]:w-full'
const scroll = 'grid h-7 place-items-center'

export function Select({ value, options, onChange, labelledBy, label, className = '' }: Props) {
  const current = options.find((o) => o.value === value)
  return (
    <Radix.Root value={value} onValueChange={onChange}>
      <Radix.Trigger className={`control group ${className}`} aria-labelledby={labelledBy} aria-label={label}>
        {current?.art && <span className={art}>{current.art}</span>}
        <span className="min-w-0 flex-1 truncate">
          <Radix.Value />
        </span>
        <Radix.Icon className="transition-transform duration-200 group-data-[state=open]:rotate-180">
          <Chevron />
        </Radix.Icon>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          className="floating z-50 max-h-[min(var(--radix-select-content-available-height),22rem)] min-w-(--radix-select-trigger-width) overflow-hidden data-[state=open]:animate-pop"
          position="popper"
          sideOffset={8}
          collisionPadding={12}
        >
          <Radix.ScrollUpButton className={scroll}>
            <Chevron up />
          </Radix.ScrollUpButton>
          <Radix.Viewport className="p-1.5">
            {options.map((o) => (
              <Radix.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 outline-none data-disabled:opacity-40 data-highlighted:bg-[#efc863] data-[state=checked]:font-bold"
              >
                {o.art && <span className={art}>{o.art}</span>}
                <Radix.ItemText>{o.label}</Radix.ItemText>
                <Radix.ItemIndicator className="ml-auto pl-3">
                  <Tick />
                </Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
          <Radix.ScrollDownButton className={scroll}>
            <Chevron />
          </Radix.ScrollDownButton>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
