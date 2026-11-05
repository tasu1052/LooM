import { cn } from '../utils/cn'

type FitValue = 'SLIM' | 'STANDARD' | 'OVER'
type FitCardProps = {
  value: FitValue
  name: string
  selected: boolean
  onChange: (value: FitValue) => void
  disabled?: boolean
}
const FITS = {
  SLIM: { label: '슬림핏', width: 'w-18.5', description: '몸에 가깝게' },
  STANDARD: { label: '정핏', width: 'w-24', description: '적당히 여유 있는' },
  OVER: { label: '오버핏', width: 'w-36.5', description: '넉넉하게' },
}

/** 같은 name의 카드로 라디오 그룹을 구성해 선호 핏을 선택한다. */
export function FitCard({ value, name, selected, onChange, disabled }: FitCardProps) {
  const fit = FITS[value]
  return (
    <label
      className={cn(
        'relative flex cursor-pointer flex-col gap-3.5 border border-line bg-surface p-4.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
        selected && 'border-2 border-accent',
        disabled && 'cursor-not-allowed opacity-30',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={selected}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="flex h-27.5 items-end justify-center overflow-hidden bg-sunken pt-4.5"
      >
        <span className={cn('h-23 border-x border-t border-line-strong', fit.width)} />
      </span>
      <span className="flex justify-between gap-2">
        <span className="text-title-default">{fit.label}</span>
        <span className="font-mono text-label-mono-small text-fg-muted">{value}</span>
      </span>
      <span className="text-body-caption text-fg-secondary">{fit.description}</span>
    </label>
  )
}
