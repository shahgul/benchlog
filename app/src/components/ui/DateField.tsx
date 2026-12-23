// The shadcn / 21st.dev date picker (react-day-picker in a Radix popover), dressed for the tool board.
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { DayPicker, type DropdownProps } from 'react-day-picker'
import 'react-day-picker/style.css'
import { day } from '../../format'
import { parseDate } from '../../warranty'
import { Select } from './Select'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The calendar's month and year lists, so it has no plain browser dropdown either. */
function Dropdown({ options = [], value, onChange, 'aria-label': label }: DropdownProps) {
  return (
    <Select
      className="!min-h-10 !w-auto !px-2.5"
      label={label}
      value={String(value)}
      options={options.map((o) => ({ value: String(o.value), label: o.label, disabled: o.disabled }))}
      // the calendar only reads target.value
      onChange={(v) => onChange?.({ target: { value: v } } as React.ChangeEvent<HTMLSelectElement>)}
    />
  )
}

/** `value` is yyyy-mm-dd, or empty for no date. */
export function DateField({ value, onChange, labelledBy }: { value: string; onChange: (value: string) => void; labelledBy: string }) {
  const [open, setOpen] = useState(false)
  const picked = value ? parseDate(value) : undefined
  const chosen = picked && !Number.isNaN(picked.getTime()) ? picked : undefined
  const [today] = useState(() => new Date())

  const choose = (v: string) => {
    onChange(v)
    setOpen(false)
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger type="button" className="control" aria-describedby={labelledBy} aria-label={value ? `Bought on ${day(value)}. Change date` : 'Bought on. Choose a date'}>
        <span className={`flex-1 text-left ${value ? '' : 'text-soft'}`}>{value ? day(value) : 'No date'}</span>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="floating calendar z-40 p-3 data-[state=open]:animate-pop" sideOffset={8} collisionPadding={12} aria-label="Choose the date">
          <DayPicker
            mode="single"
            required
            autoFocus
            captionLayout="dropdown"
            navLayout="around"
            startMonth={new Date(Math.min(1990, chosen?.getFullYear() ?? 1990), 0)}
            endMonth={new Date(Math.max(today.getFullYear() + 1, chosen?.getFullYear() ?? 0), 11)}
            defaultMonth={chosen ?? today}
            selected={chosen}
            onSelect={(d) => choose(iso(d))}
            components={{ Dropdown }}
          />
          <div className="mt-2 flex justify-between gap-2">
            <button type="button" className="btn !min-h-10" onClick={() => choose('')}>
              No date
            </button>
            <button type="button" className="btn primary !min-h-10" onClick={() => choose(iso(today))}>
              Today
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
