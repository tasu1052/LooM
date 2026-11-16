import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { HangerIcon } from '../../../shared/ui/HangerIcon'
import { useToast } from '../../../shared/ui/toastContext'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import { addClosetClothes } from '../../recommend/api'
import { deleteOutfit, getOutfit } from '../api'
import { piecesOf, totalPrice } from '../pieces'
import type { OutfitResponse, Slot } from '../types'

const DETAIL_ORDER: Slot[] = ['outer', 'top', 'bottom']

/**
 * OUTFIT-03 상세. 큰 제목(추천 세트 · 직접 조합) 아래 옷마다 큰 사진 · 가격 · 구매 링크(쇼핑몰 새 창),
 * 맨 아래 합계. 옷마다 [담기] 로 옷장 단벌에 넣는다 (CLOSET-02, S15P31A104-181).
 * [코디 삭제] OUTFIT-05. 입어보기는 내 코디 탭의 실시간 착장 시작에서만. 수정은 삭제 후 재생성 (#63)
 */
export function OutfitDetail({ outfitId }: { outfitId: number }) {
  const navigate = useNavigate()
  const showToast = useToast()
  const [outfit, setOutfit] = useState<OutfitResponse | null>(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  /** 이 화면에서 옷장에 담은 clothesId — 이미 있던 것(409)도 담긴 것으로 본다 */
  const [saved, setSaved] = useState<number[]>([])

  useEffect(() => {
    const controller = new AbortController()
    getOutfit(outfitId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setOutfit(result)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(
          err instanceof ApiError && err.status === 404
            ? '없거나 이미 지워진 코디예요.'
            : getErrorMessage(err, '코디를 불러오지 못했어요.'),
        )
      })
    return () => controller.abort()
  }, [outfitId])

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteOutfit(outfitId)
      showToast({ message: '코디를 지웠어요' })
      navigate('/outfits', { replace: true })
    } catch (err) {
      setDeleting(false)
      setConfirming(false)
      showToast({
        message:
          err instanceof ApiError && err.status === 404
            ? '이미 지워진 코디예요'
            : getErrorMessage(err, '코디를 지우지 못했어요.'),
      })
    }
  }

  async function handleAdd(clothesId: number) {
    try {
      await addClosetClothes(clothesId)
      showToast({ message: '옷장에 담았어요' })
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409)) {
        showToast({ message: getErrorMessage(err, '옷장에 담지 못했어요.') })
        return
      }
      showToast({ message: '이미 옷장에 있어요' })
    }
    setSaved((prev) => [...prev, clothesId])
  }

  if (error)
    return (
      <p role="alert" className="text-body-small text-danger">
        {error}
      </p>
    )
  if (!outfit)
    return (
      <p role="status" className="text-body-small text-fg-muted">
        코디를 불러오고 있어요.
      </p>
    )
  const pieces = piecesOf(outfit)
  const hasUnavailable = pieces.some(({ item }) => !item.available)
  const fromSet = outfit.closetOutfitId !== null
  const total = totalPrice(pieces.map(({ item }) => item))
  // 아우터 → 상의 → 하의 순 (시안)
  const ordered = DETAIL_ORDER.flatMap((slot) => pieces.filter((piece) => piece.slot === slot))
  return (
    <section className="flex flex-col">
      {/* 머리: 제목은 원래대로 "코디 상세"(page-frame h1 과 같은 크기), 출처는 목록과 같은 뱃지. 번호 · 날짜 없음 */}
      <header className="border-0 border-b border-solid border-line-strong pb-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="m-0 text-[36px] font-semibold tracking-[-0.7px]">코디 상세</h1>
          {/* 코디 삭제는 제목 줄 오른쪽 위 */}
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="shrink-0 border-0 bg-transparent p-0 text-ui-link text-fg-muted underline hover:text-danger"
          >
            코디 삭제
          </button>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span
            className={cn(
              'inline-block border border-solid px-1.5 py-0.5 text-body-micro',
              fromSet ? 'border-accent text-fg-accent' : 'border-line text-fg-muted',
            )}
          >
            {fromSet ? '추천 세트' : '직접 조합'}
          </span>
          <span className="font-mono text-label-mono-small text-fg-muted uppercase">
            {ordered.length} pieces
          </span>
        </div>
      </header>
      {/* 옷마다 큰 사진 · 부위 · 이름 · 가격 · 담기 · 구매 링크 */}
      <ul className="m-0 mt-10 grid list-none grid-cols-1 gap-x-9 gap-y-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map(({ slot, label, item }) => (
          <li key={slot} className="flex min-w-0 flex-col">
            <div className="relative isolate aspect-[4/5] overflow-hidden bg-sunken">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.available ? (item.name ?? '') : '판매 종료'}
                  className={cn(
                    'absolute inset-0 size-full object-contain p-[12%] mix-blend-multiply',
                    !item.available && 'opacity-40',
                  )}
                />
              )}
            </div>
            <p className="m-0 mt-5 font-mono text-label-mono-small text-fg-muted">
              {slot.toUpperCase()} · {label}
            </p>
            <p
              className={cn(
                'm-0 mt-1.5 truncate text-ui-item-name',
                item.available ? 'text-fg' : 'text-fg-disabled',
              )}
            >
              {item.name ?? `#${item.clothesId}`}
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <span className="text-title-default text-fg">
                {item.available ? formatPrice(item.price ?? '') : '판매 종료'}
              </span>
              {item.available && (
                <span className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    disabled={saved.includes(item.clothesId)}
                    aria-label={`${item.name ?? label} 옷장에 담기`}
                    onClick={() => handleAdd(item.clothesId)}
                    className={cn(
                      'inline-flex h-8 items-center gap-1 border border-solid border-line-strong px-3 text-body-caption font-semibold',
                      saved.includes(item.clothesId)
                        ? 'bg-inverse text-fg-inverse'
                        : 'cursor-pointer bg-surface text-fg hover:bg-sunken',
                    )}
                  >
                    {saved.includes(item.clothesId) ? (
                      '✓ 담음'
                    ) : (
                      <>
                        <HangerIcon className="size-4" />
                        담기
                      </>
                    )}
                  </button>
                  {item.purchaseUrl && (
                    <a
                      href={item.purchaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${item.name ?? label} 구매 (새 창)`}
                      className="text-ui-link text-fg"
                    >
                      구매 ↗
                    </a>
                  )}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {/* 합계 */}
      <p className="m-0 mt-12 flex flex-wrap items-baseline gap-4 border-0 border-t border-solid border-line-strong pt-8">
        <span className="text-body-small text-fg-muted">합계</span>
        <span className="text-heading-card text-fg">{formatPrice(String(total))}</span>
        {hasUnavailable && (
          <span className="text-body-caption text-fg-muted">판매 종료된 옷은 빠졌어요</span>
        )}
      </p>
      <Dialog
        open={confirming}
        onClose={() => !deleting && setConfirming(false)}
        title="이 코디를 지울까요?"
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setConfirming(false)}
              disabled={deleting}
            >
              취소
            </Button>
            <Button size="md" onClick={handleDelete} disabled={deleting}>
              지우기
            </Button>
          </>
        }
      >
        옷장의 단벌과 세트는 그대로 남아요.
      </Dialog>
    </section>
  )
}
