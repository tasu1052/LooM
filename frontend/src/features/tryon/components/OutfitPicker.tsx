import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { cn } from '../../../shared/utils/cn'
import { listOutfits } from '../../outfit/api'
import { SLOTS, type OutfitResponse } from '../../outfit/types'

type Props = {
  selectedId: number | null
  onSelect: (outfit: OutfitResponse) => void
  /** 첫 로드 후 목록을 알려준다 (?outfitId 로 초기 선택) */
  onLoaded?: (outfits: OutfitResponse[]) => void
  /** 세션 중이고 보는 코디가 아직 적용 전일 때만 */
  canApply: boolean
  /** 보는 코디가 지금 입혀진 코디 → [입는 중] */
  wearing: boolean
  /** 판매 종료 단품이 있어 입어볼 수 없는 코디 (S15P31A104-179) */
  unavailable: boolean
  onApply: () => void
}

// 상의 · 하의, 아우터가 있으면 마지막에 (09 리디자인)
const ROWS = (['top', 'bottom', 'outer'] as const).map((slot) =>
  SLOTS.find((s) => s.slot === slot)!,
)

/**
 * 오른쪽 380px 코디 고르기 (OUTFIT-02). ‹ › 는 보는 코디만 바꾸고 끝에서 처음으로 돈다.
 * [이 코디 입기] 를 눌러야 적용 (S15P31A104-153)
 */
export function OutfitPicker({
  selectedId,
  onSelect,
  onLoaded,
  canApply,
  wearing,
  unavailable,
  onApply,
}: Props) {
  const [outfits, setOutfits] = useState<OutfitResponse[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    // ponytail: 첫 100개만 (OutfitList 와 동일)
    listOutfits(0, 100, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return
        setOutfits(page.items)
        onLoaded?.(page.items)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, '코디를 불러오지 못했어요.'))
      })
    return () => controller.abort()
    // onLoaded 는 첫 로드에만 필요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  const index = outfits
    ? Math.max(
        0,
        outfits.findIndex((o) => o.outfitId === selectedId),
      )
    : 0
  const outfit = outfits?.[index]
  const move = (delta: number) => {
    if (!outfits?.length) return
    onSelect(outfits[(index + delta + outfits.length) % outfits.length])
  }

  return (
    <section
      aria-label="코디 고르기"
      className="flex flex-col self-start border border-solid border-fg bg-surface"
    >
      <ArrowKeys onMove={move} />
      <div className="flex items-center justify-between gap-3 border-0 border-b border-solid border-line-subtle px-5 py-4">
        <h2 className="m-0 text-base font-bold text-fg">코디 고르기</h2>
        {outfits && outfits.length > 0 && (
          <div className="flex items-center gap-3">
            <PageButton label="이전 코디" onClick={() => move(-1)}>
              ‹
            </PageButton>
            <span className="font-mono text-xs text-fg">
              {index + 1} / {outfits.length}
            </span>
            <PageButton label="다음 코디" onClick={() => move(1)}>
              ›
            </PageButton>
          </div>
        )}
      </div>

      {/* 아우터 유무와 상관없이 3줄(112px × 3 + 간격 + 여백) 높이를 잡아 [이 코디 입기] 위치를 고정 */}
      <div className="flex min-h-102 flex-col gap-4 p-5">
        {error ? (
          <>
            <p role="alert" className="m-0 text-body-small text-danger">
              {error}
            </p>
            <Button
              variant="secondary"
              size="md"
              className="self-start"
              onClick={() => (setError(''), setAttempt((n) => n + 1))}
            >
              다시 시도
            </Button>
          </>
        ) : outfits === null ? (
          <p role="status" className="m-0 text-body-small text-fg-muted">
            코디를 불러오고 있어요.
          </p>
        ) : !outfit ? (
          <>
            <p className="m-0 text-body-small text-fg-muted">
              아직 코디가 없어요. 코디를 만들어야 입어볼 수 있어요.
            </p>
            {/* 코디는 옷장 탭 "내 코디 엮기" 에서 만든다 (S15P31A104-164) */}
            <Link to="/closet" className="self-start no-underline">
              <Button size="md">코디 만들기</Button>
            </Link>
          </>
        ) : (
          <>
            {ROWS.map(({ slot, label }) => {
              const item = outfit.clothesList[slot]
              if (!item) return null
              return (
                <div key={slot} className="flex items-center gap-4">
                  <div className="h-28 w-24 shrink-0 bg-[#FAFAFA]">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="size-full object-cover mix-blend-multiply"
                      />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="font-mono text-[11px] text-fg-muted uppercase">
                      {slot} · {label}
                    </span>
                    <span
                      className={cn(
                        // 2줄까지, 띄어쓰기 없는 긴 이름도 칸 안에서 끊는다
                        'line-clamp-2 text-base font-semibold break-keep wrap-anywhere',
                        item.available ? 'text-fg' : 'text-fg-disabled',
                      )}
                    >
                      {item.available ? (item.name ?? `#${item.clothesId}`) : '판매 종료'}
                    </span>
                  </div>
                </div>
              )
            })}
            {unavailable && (
              <p role="alert" className="m-0 text-body-small text-fg-muted">
                판매 종료된 옷이 있어 입어볼 수 없어요.
              </p>
            )}
          </>
        )}
      </div>

      {outfit && (
        <button
          type="button"
          disabled={!canApply}
          onClick={onApply}
          className={cn(
            'h-14 w-full cursor-pointer border-0 text-base font-bold text-fg-inverse',
            wearing ? 'bg-fg-secondary' : 'bg-fg hover:bg-fg-secondary',
            !wearing && 'disabled:cursor-not-allowed disabled:opacity-40',
          )}
        >
          {wearing ? '입는 중' : '이 코디 입기'}
        </button>
      )}
    </section>
  )
}

function PageButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-8 cursor-pointer items-center justify-center border border-solid border-line bg-surface text-base text-fg hover:border-fg"
    >
      {children}
    </button>
  )
}

/** ← → 로도 넘긴다. 입력 중엔 무시 */
function ArrowKeys({ onMove }: { onMove: (delta: number) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) return
      if (e.key === 'ArrowLeft') onMove(-1)
      if (e.key === 'ArrowRight') onMove(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onMove])
  return null
}
