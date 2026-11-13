import { Badge } from './Badge'
import { LikeMark } from './LikeMark'
import { ProductImage } from './ProductImage'
import { cn } from '../utils/cn'

type ProductCardProps = {
  src?: string | null
  alt: string
  brand?: string
  name: string
  meta?: string
  selected?: boolean
  feedback?: 'none' | 'like' | 'dislike'
  showBrand?: boolean
  showBadge?: boolean
  className?: string
}

/** 추천과 옷장에서 상품 정보와 피드백 결과를 표시한다. 선택과 구매 동작은 부모가 제공한다. */
export function ProductCard({
  src,
  alt,
  brand,
  name,
  meta,
  selected = false,
  feedback = 'none',
  showBrand = true,
  showBadge = false,
  className,
}: ProductCardProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div
        className={cn(
          // 4:5 고정. 사진 비율이 달라도 칸 높이가 같도록 사진은 칸 안에 깔고 잘라낸다
          'relative aspect-4/5 w-full shrink-0 overflow-hidden bg-placeholder',
          selected && 'outline-2 outline-offset-5 outline-accent',
        )}
      >
        <ProductImage src={src} alt={alt} className="absolute inset-0 size-full object-cover" />
        {showBadge && (
          <Badge tone="thread" className="absolute top-2.5 left-2.5">
            IN OUTFIT
          </Badge>
        )}
        {feedback === 'like' && <LikeMark className="absolute top-3 right-3" />}
        {feedback === 'dislike' && (
          <div className="absolute inset-0 flex items-center justify-center bg-surface/62 px-2 text-center font-mono text-label-mono-small text-fg-secondary">
            별로예요 · 다음 추천에서 줄일게요
          </div>
        )}
      </div>
      <div className={cn('flex min-w-0 flex-col gap-0.5', feedback === 'dislike' && 'opacity-40')}>
        {showBrand && brand && <span className="text-ui-brand-name text-fg">{brand}</span>}
        <span className="line-clamp-2 break-words text-body-small text-fg-secondary">{name}</span>
        {meta && (
          <span className="font-mono text-label-mono-small text-fg-muted uppercase">{meta}</span>
        )}
      </div>
    </div>
  )
}
