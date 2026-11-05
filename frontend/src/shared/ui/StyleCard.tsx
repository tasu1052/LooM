import { cn } from '../utils/cn'

/** 랜딩 등에서 스타일 사진과 라벨을 보여준다. */
export function StyleCard({
  src,
  alt,
  label,
  selected = false,
  order,
}: {
  src?: string | null
  alt: string
  label: string
  selected?: boolean
  order?: string
}) {
  return (
    <div
      className={cn(
        'relative aspect-square w-full bg-placeholder',
        selected && 'outline-2 outline-offset-5 outline-accent',
      )}
    >
      {src && <img src={src} alt={alt} className="size-full object-cover" />}
      <span className="absolute bottom-4 left-4 bg-surface px-3 py-1 text-ui-tag">{label}</span>
      {selected && order && (
        <span className="absolute top-4 right-4 font-mono text-label-mono-small text-fg-accent">
          {order}
        </span>
      )}
    </div>
  )
}
