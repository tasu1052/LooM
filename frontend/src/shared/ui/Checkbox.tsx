import type { InputHTMLAttributes } from 'react'
type CheckboxProps = InputHTMLAttributes<HTMLInputElement> & { label: string }
export function Checkbox({ label, ...props }: CheckboxProps) {
  return (
    <label className="checkbox">
      <input {...props} type="checkbox" />
      <span>{label}</span>
    </label>
  )
}
