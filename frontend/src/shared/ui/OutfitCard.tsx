import { cn } from '../utils/cn'

type Piece = { src?: string | null; alt: string } | null

/** 코디의 아우터, 상의, 하의와 이름을 표시한다. */
export function OutfitCard({
  name,
  meta,
  outer,
  top,
  bottom,
}: {
  name: string
  meta?: string
  outer: Piece
  top: Piece
  bottom: Piece
}) {
  const pieces = [
    { label: '아우터', piece: outer, size: 'h-24 w-48.5' },
    { label: '상의', piece: top, size: 'h-22 w-43.5' },
    { label: '하의', piece: bottom, size: 'h-30 w-37.5' },
  ]
  return (
    <article className="border border-line-strong bg-surface">
      <div className="flex flex-col items-center gap-1.5 bg-sunken py-7">
        {pieces.map(({ label, piece, size }) => (
          <div
            key={label}
            aria-label={piece ? label : label + ' 없음'}
            className={cn(
              'max-w-full',
              size,
              piece ? 'bg-placeholder-strong' : 'border border-dashed border-line',
            )}
          >
            {piece?.src && (
              <img src={piece.src} alt={piece.alt} className="size-full object-cover" />
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5 border-t border-line-subtle p-5">
        <span className="text-title-default">{name}</span>
        {meta && (
          <span className="font-mono text-label-mono-small text-fg-muted uppercase">{meta}</span>
        )}
      </div>
    </article>
  )
}
