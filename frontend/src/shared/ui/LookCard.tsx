import type { ButtonHTMLAttributes } from 'react'
import check from '../../assets/figma/look-check.svg'
import { cn } from '../utils/cn'

type LookCardProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  src?: string | null
  alt: string
  number: string
  selected?: boolean
}

/** 온보딩에서 옷 사진을 선택한다. 선택 상태는 부모에서 관리한다. */
export function LookCard({
  src,
  alt,
  number,
  selected = false,
  className,
  ...props
}: LookCardProps) {
  return (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      aria-label={alt}
      className={cn(
        'relative block w-full border-0 bg-transparent p-0 text-left',
        selected && 'outline-2 outline-offset-4 outline-accent',
        className,
      )}
    >
      <span className="relative block aspect-3/4 w-full bg-placeholder">
        {src && <img src={src} alt="" className="size-full object-cover" />}
        <span className="absolute top-2 left-2 font-mono text-label-mono-small text-fg-muted">
          {number}
        </span>
        {selected && (
          <span className="absolute top-2 right-2 flex size-5.5 items-center justify-center bg-accent">
            <img src={check} alt="" />
          </span>
        )}
      </span>
    </button>
  )
}
