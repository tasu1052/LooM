import type { ButtonHTMLAttributes } from 'react'
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary'
  size?: 'large' | 'medium'
}
export function Button({
  variant = 'primary',
  size = 'large',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={['button', 'button--' + variant, 'button--' + size, className].join(' ')}
    />
  )
}
