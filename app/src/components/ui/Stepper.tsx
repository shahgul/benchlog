/** A number field with its own minus and plus, in place of the browser's tiny arrows. */
interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> {
  value: number
  min: number
  onChange: (value: number) => void
  /** what one of these is, for the buttons: "quantity" */
  what: string
}

export function Stepper({ value, min, onChange, what, ...input }: Props) {
  const key = 'grid w-12 flex-none place-items-center border-0 bg-transparent p-0 text-2xl font-bold transition-colors hover:bg-[#efc863] disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <span className="control stepper !gap-0 !p-0">
      <button type="button" className={`${key} rounded-l-[9px]`} aria-label={`Less ${what}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <input {...input} type="number" min={min} step={1} inputMode="numeric" value={value || ''} onChange={(e) => onChange(Number(e.target.value))} />
      <button type="button" className={`${key} rounded-r-[9px]`} aria-label={`More ${what}`} onClick={() => onChange(Math.max(min, value) + 1)}>
        +
      </button>
    </span>
  )
}
