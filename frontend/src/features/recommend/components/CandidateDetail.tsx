import { useEffect, useRef } from 'react'
import { ProductImage } from '../../../shared/ui/ProductImage'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import type { Feedback, RecommendItem } from '../types'

type Props = {
  /** null 이면 닫힘 */
  item: RecommendItem | null
  feedback?: Feedback
  isSaved: boolean
  onClose: () => void
  onFeedback: (feedback: Feedback) => void
  onToggleSave: () => void
}

/**
 * 단벌 추천 상세 — 오른쪽 드로어 (오늘의 단벌 시안). 사진 · 이름 · 가격 · 피드백 · 옷장에 담기 · 구매.
 * 네이티브 <dialog> 라 포커스가 안에 갇히고 ESC · 바깥 클릭으로 닫힌다.
 * 피드백은 한 번만 보낼 수 있다(#54) — 고르면 두 버튼을 잠근다 (시안의 "다시 눌러 해제" 는 API 가 막는다)
 */
export function CandidateDetail({
  item,
  feedback,
  isSaved,
  onClose,
  onFeedback,
  onToggleSave,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const open = item !== null

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={item ? `${item.name} 상세` : '상세'}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(520px,100%)] max-w-none overflow-y-auto border-0 border-l border-solid border-line-strong bg-surface p-0 text-fg backdrop:bg-[rgb(17_17_17/0.32)]"
    >
      {item && (
        // 한 화면에 다 보이게: 사진이 남는 높이만 쓰고(flex-1), 글 · 버튼은 아래에 고정 높이.
        // 아주 낮은 화면에서만 사진이 최소 높이까지 줄어든 뒤 스크롤된다
        <div className="flex min-h-full flex-col">
          <div className="relative min-h-55 flex-1 bg-placeholder">
            <ProductImage
              src={item.imageUrl}
              alt={item.name}
              className="absolute inset-0 size-full object-contain mix-blend-multiply"
            />
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              className="absolute top-3 right-3 flex size-9 cursor-pointer items-center justify-center border-0 bg-surface p-0 text-xl leading-none text-fg hover:text-fg-accent"
            >
              ×
            </button>
          </div>
          <div className="flex shrink-0 flex-col gap-5 px-7 pt-6 pb-7">
            <div className="flex flex-col gap-1.5">
              <h2 className="m-0 line-clamp-2 text-[20px] leading-[1.4] font-bold [overflow-wrap:anywhere]">
                {item.name}
              </h2>
              <p className="m-0 text-[18px] font-semibold">
                {item.available ? formatPrice(item.price) : '판매 종료'}
              </p>
            </div>

            <div className="flex flex-col gap-3 border-0 border-y border-solid border-line-subtle py-5">
              <p className="m-0 text-body-small text-fg-secondary">이 추천, 어땠나요?</p>
              <div className="grid grid-cols-2 gap-2">
                {(['LIKE', 'DISLIKE'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={feedback === value}
                    disabled={!item.available || feedback !== undefined}
                    onClick={() => onFeedback(value)}
                    className={cn(
                      'h-12 border border-solid text-body-small font-semibold enabled:cursor-pointer',
                      feedback === value
                        ? // 고른 답은 잠겨도 흐리지 않는다 (전역 disabled 투명도 덮기)
                          'border-inverse bg-inverse text-fg-inverse disabled:opacity-100'
                        : 'border-line bg-surface text-fg enabled:hover:border-line-strong disabled:text-fg-disabled',
                    )}
                  >
                    {value === 'LIKE' ? '좋아요' : '별로예요'}
                  </button>
                ))}
              </div>
              <p className="m-0 text-[12px] text-fg-muted">
                {feedback
                  ? '다음 추천에 반영돼요 · 한 번 남기면 바꿀 수 없어요'
                  : '다음 추천에 반영돼요'}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={isSaved}
                disabled={!item.available}
                onClick={onToggleSave}
                className="h-13.5 flex-1 cursor-pointer border-0 bg-inverse px-4 text-ui-button text-fg-inverse not-disabled:hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-30"
              >
                {isSaved ? '✓ 옷장에 담았어요' : '옷장에 담기'}
              </button>
              {item.available && item.purchaseUrl && (
                <a
                  href={item.purchaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-13.5 shrink-0 items-center border border-solid border-line-strong px-5 text-ui-button text-fg no-underline hover:bg-sunken"
                >
                  구매 ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  )
}
