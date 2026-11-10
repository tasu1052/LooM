import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { useToast } from '../../../shared/ui/toastContext'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import { deleteOutfit, listOutfits } from '../api'
import { piecesOf, totalPrice } from '../pieces'
import type { OutfitResponse } from '../types'
import { OutfitCollage } from '../../../shared/ui/OutfitCollage'

/**
 * OUTFIT-02 코디 목록. 카드 그리드 — 옷 사진 콜라주, 아래 출처(추천 세트 · 직접 조합) · 구성 옷 · 총가격,
 * 뱃지 오른쪽 × 는 삭제(OUTFIT-05, 확인 후). 수정은 없다(#63). 사진 → 상세.
 * 코디는 옷장 탭의 내 코디 엮기에서 만든다 (/outfits/new 진입 버튼 없음)
 */
export function OutfitList() {
  const showToast = useToast()
  const [outfits, setOutfits] = useState<OutfitResponse[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<OutfitResponse | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    // ponytail: 첫 100개만. 코디가 100개 넘으면 무한 스크롤
    listOutfits(0, 100, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setOutfits(page.items)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, '코디를 불러오지 못했어요.'))
      })
    return () => controller.abort()
  }, [attempt])

  async function handleDelete() {
    if (!pendingDelete) return
    const { outfitId } = pendingDelete
    setDeleting(true)
    try {
      await deleteOutfit(outfitId)
      showToast({ message: '코디를 지웠어요' })
      setOutfits((prev) => prev?.filter((o) => o.outfitId !== outfitId) ?? null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setOutfits((prev) => prev?.filter((o) => o.outfitId !== outfitId) ?? null)
        showToast({ message: '이미 지워진 코디예요' })
      } else {
        showToast({ message: getErrorMessage(err, '코디를 지우지 못했어요.') })
      }
    } finally {
      setDeleting(false)
      setPendingDelete(null)
    }
  }

  return (
    <section className="flex flex-col gap-6">
      {error && (
        <div className="flex flex-col items-start gap-4">
          <p role="alert" className="text-body-small text-danger">
            {error}
          </p>
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              setError('')
              setAttempt((n) => n + 1)
            }}
          >
            다시 시도
          </Button>
        </div>
      )}
      {!error && outfits === null && (
        <p role="status" className="text-body-small text-fg-muted">
          코디를 불러오고 있어요.
        </p>
      )}
      {outfits !== null && outfits.length === 0 && (
        <p role="status" className="text-body-small text-fg-muted">
          아직 코디가 없어요. 옷장에서 옷을 담아 첫 코디를 만들어보세요.
        </p>
      )}
      {outfits !== null && outfits.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-8 p-0 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {outfits.map((outfit) => {
            const pieces = piecesOf(outfit)
            // 번호 없음. 상세 링크 · 삭제 버튼의 이름(스크린리더)으로만 쓴다
            const name = pieces
              .map(({ item }) => (item.available ? (item.name ?? '') : '판매 종료'))
              .join(' · ')
            const fromSet = outfit.closetOutfitId !== null
            const total = totalPrice(pieces.map(({ item }) => item))
            return (
              <li key={outfit.outfitId} className="flex min-w-0 flex-col">
                <Link
                  to={`/outfits/${outfit.outfitId}`}
                  aria-label={`${name} 상세`}
                  className="group block text-fg no-underline"
                >
                  <OutfitCollage pieces={pieces} />
                </Link>
                <div className="mt-3 flex items-start justify-between gap-2">
                  {/* 어디서 왔는지: 추천받은 세트를 그대로 / 옷장 단벌을 직접 조합 (closetOutfitId 유무, #76) */}
                  <span
                    className={cn(
                      'inline-block border border-solid px-1.5 py-0.5 text-body-micro',
                      fromSet ? 'border-accent text-fg-accent' : 'border-line text-fg-muted',
                    )}
                  >
                    {fromSet ? '추천 세트' : '직접 조합'}
                  </span>
                  <button
                    type="button"
                    aria-label={`${name} 삭제`}
                    onClick={() => setPendingDelete(outfit)}
                    className="-mt-1 -mr-1 shrink-0 border-0 bg-transparent p-1 text-lg leading-none text-fg-muted hover:text-fg"
                  >
                    ×
                  </button>
                </div>
                {/* 구성 옷은 한 줄에 하나씩: 부위 · 이름 */}
                <ul className="m-0 mt-2 mb-3 flex list-none flex-col gap-1 p-0">
                  {pieces.map(({ slot, label, item }) => (
                    <li key={slot} className="flex min-w-0 items-baseline gap-2">
                      <span className="w-9 shrink-0 font-mono text-label-mono-small text-fg-muted">
                        {label}
                      </span>
                      <span
                        className={cn(
                          'truncate text-body-caption',
                          item.available ? 'text-fg' : 'text-fg-disabled',
                        )}
                      >
                        {item.available ? (item.name ?? '') : '판매 종료'}
                      </span>
                    </li>
                  ))}
                </ul>
                {/* 코디 총가격. 판매 종료는 빼고 더한다. 옷 벌 수가 달라도 같은 줄 카드끼리 높이가 맞게 카드 맨 아래에 붙인다 */}
                {total > 0 && (
                  <p className="m-0 mt-auto flex items-baseline justify-between gap-2 border-0 border-t border-solid border-line-subtle pt-2.5">
                    <span className="font-mono text-label-mono-small text-fg-muted">총가격</span>
                    <span className="text-ui-item-name text-fg">{formatPrice(String(total))}</span>
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Dialog
        open={pendingDelete !== null}
        onClose={() => !deleting && setPendingDelete(null)}
        title="이 코디를 지울까요?"
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setPendingDelete(null)}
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
