import { OutfitCollage } from '../../../shared/ui/OutfitCollage'
import { ProductCard } from '../../../shared/ui/ProductCard'
import { cn } from '../../../shared/utils/cn'
import { SLOT_LABELS, SLOT_ORDER, type ClosetItem } from '../types'

type Props = {
  item: ClosetItem
  /** 지금 내 코디 엮기 패널에 담겨 있다 — 인디고 테두리 + IN OUTFIT (Figma 07) */
  inOutfit: boolean
  /** 편집 모드 — × 를 보여 주고, 카드를 눌러도 담기지 않는다 */
  editing: boolean
  /** 카드 본문 클릭 = 오른쪽 내 코디 엮기에 담기 (단벌은 슬롯으로, 세트는 그대로) */
  onPick: () => void
  onDelete: () => void
}

/**
 * 삭제 = 편집 모드에서만 사진 오른쪽 위 × (카드 담기 버튼 밖, 위에 겹쳐 띄운다). 흰 바탕이라 어떤 사진 위에서도 보인다.
 * 확인 다이얼로그는 ClosetEntry 가 띄운다
 */
function DeleteMark({ label, onDelete }: { label: string; onDelete: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onDelete}
      className="absolute top-2 right-2 z-10 flex size-7 items-center justify-center border-0 bg-surface/90 p-0 text-base leading-none text-fg-muted hover:text-fg"
    >
      ×
    </button>
  )
}

/**
 * 구매 = 카드 맨 아래 오른쪽 "구매 ↗" 링크 하나 (쇼핑몰 새 창).
 * 이름 줄 수가 달라도 같은 줄 카드끼리 높이가 맞게 카드 바닥에 붙인다(mt-auto)
 */
function PurchaseLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="mt-auto self-end px-1.75 text-body-micro text-fg underline underline-offset-2 hover:text-fg-accent"
    >
      구매 ↗
    </a>
  )
}

/** 옷장 카드 1장 (Figma ProductCard · 옷장 변형: 브랜드 숨김, 메타 = 카테고리). 삭제된 의류는 흐리게 (spec/04) */
export function ClosetCard({ item, inOutfit, editing, onPick, onDelete }: Props) {
  const pick = editing ? undefined : onPick
  if (item.type === 'SINGLE' && item.clothes) {
    const clothes = item.clothes
    const name = clothes.name ?? '판매 종료된 단벌'
    return (
      <li className="relative flex min-w-0 flex-col gap-2">
        {editing && <DeleteMark label={`${name} 삭제`} onDelete={onDelete} />}
        <button
          type="button"
          disabled={!clothes.available}
          aria-label={`${name} 코디에 담기`}
          aria-pressed={inOutfit}
          onClick={pick}
          className={cn(
            'block w-full border-0 bg-transparent p-0 text-left',
            !editing && 'enabled:cursor-pointer',
            !clothes.available && 'opacity-30',
          )}
        >
          <ProductCard
            src={clothes.imageUrl}
            alt={name}
            name={name}
            meta={clothes.available ? (clothes.category ?? '') : '판매 종료'}
            showBrand={false}
            selected={inOutfit}
            showBadge={inOutfit}
          />
        </button>
        {clothes.available && clothes.purchaseUrl && <PurchaseLink url={clothes.purchaseUrl} />}
      </li>
    )
  }

  const slots = SLOT_ORDER.filter((slot) => item.clothesList?.[slot])
  return (
    <li className="relative flex min-w-0 flex-col gap-2">
      {editing && <DeleteMark label={`세트 ${item.closetEntryId} 삭제`} onDelete={onDelete} />}
      <button
        type="button"
        aria-label={`세트 ${item.closetEntryId} 코디에 담기`}
        aria-pressed={inOutfit}
        onClick={pick}
        className={cn(
          'block w-full border-0 bg-transparent p-0 text-left',
          !editing && 'cursor-pointer',
          inOutfit && 'outline-2 outline-offset-5 outline-accent',
        )}
      >
        {/* 세트 = 구성 옷을 겹친 콜라주 (내 코디 카드와 같은 모양). 2×2 칸은 3벌이면 한 칸이 비어 어수선했다 */}
        <OutfitCollage pieces={slots.map((slot) => ({ slot, item: item.clothesList![slot]! }))} />
        <span className="mt-1.5 block px-1.75 font-mono text-label-mono-small text-fg-muted uppercase">
          Set · {slots.length} pieces
        </span>
        {/* 구성 옷 이름 — 콜라주에서 사라진 부위 라벨 대신 */}
        <span className="mt-1 block truncate px-1.75 text-body-caption text-fg">
          {slots
            .map((slot) => {
              const clothes = item.clothesList![slot]!
              return clothes.available ? (clothes.name ?? SLOT_LABELS[slot]) : '판매 종료'
            })
            .join(' · ')}
        </span>
      </button>
    </li>
  )
}
