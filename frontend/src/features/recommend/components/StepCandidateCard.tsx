import { ProductCard } from '../../../shared/ui/ProductCard'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import type { RecommendItem } from '../types'

type Props = {
  item: RecommendItem
  /** 이번 단계에서 고른 카드 — 인디고 2px 테두리 */
  selected: boolean
  onSelect: () => void
}

/**
 * 단계별 세트 추천의 후보 1개 (Figma ProductCard). 세트를 엮는 중이라 고르기만 한다 —
 * 담기 · 구매 · 피드백은 없다. 담기는 완성 화면에서 세트로 한 번에.
 */
export function StepCandidateCard({ item, selected, onSelect }: Props) {
  const soldOut = !item.available
  return (
    <li className={cn(soldOut && 'opacity-30')}>
      <button
        type="button"
        disabled={soldOut}
        aria-label={`${item.name} 선택`}
        aria-pressed={selected}
        onClick={onSelect}
        className="block w-full border-0 bg-transparent p-0 text-left enabled:cursor-pointer"
      >
        <ProductCard
          src={item.imageUrl}
          alt={item.name}
          name={item.name}
          meta={soldOut ? '판매 종료' : formatPrice(item.price)}
          selected={selected}
        />
      </button>
    </li>
  )
}
