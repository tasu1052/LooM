import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { listOutfits } from '../../outfit/api'
import { ClothesStack } from '../../outfit/components/ClothesStack'
import type { OutfitResponse } from '../../outfit/types'

type Props = {
  selectedId: number | null
  onSelect: (outfit: OutfitResponse) => void
  /** 첫 로드 후 목록을 알려준다 (?outfitId 로 초기 선택) */
  onLoaded?: (outfits: OutfitResponse[]) => void
  /** 세션 중이고 보는 코디가 아직 적용 전일 때만 */
  canApply: boolean
  /** 판매 종료 단품이 있어 입어볼 수 없는 코디 (S15P31A104-179) */
  unavailable: boolean
  onApply: () => void
}

/** 오른쪽 코디 한 장 + ‹ › 넘김 (OUTFIT-02). 넘김은 미리보기, [코디 입기] 를 눌러야 적용 (S15P31A104-153) */
export function OutfitPicker({
  selectedId,
  onSelect,
  onLoaded,
  canApply,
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

  if (error)
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="text-body-small text-danger">
          {error}
        </p>
        <Button
          variant="secondary"
          size="md"
          onClick={() => (setError(''), setAttempt((n) => n + 1))}
        >
          다시 시도
        </Button>
      </div>
    )
  if (outfits === null)
    return (
      <p role="status" className="text-body-small text-fg-muted">
        코디를 불러오고 있어요.
      </p>
    )
  if (outfits.length === 0)
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-body-small text-fg-muted">
          아직 코디가 없어요. 코디를 만들어야 입어볼 수 있어요.
        </p>
        {/* 코디는 옷장 탭 "내 코디 엮기" 에서 만든다 (S15P31A104-164) */}
        <Link to="/closet" className="no-underline">
          <Button size="md">코디 만들기</Button>
        </Link>
      </div>
    )
  const index = Math.max(
    0,
    outfits.findIndex((o) => o.outfitId === selectedId),
  )
  const outfit = outfits[index]
  const move = (delta: number) => {
    const next = outfits[index + delta]
    if (next) onSelect(next)
  }
  return (
    <section aria-label="코디 고르기" className="border border-line bg-surface p-3">
      <ArrowKeys onMove={move} />
      <p className="m-0 text-center font-mono text-label-mono-small uppercase text-fg-muted">
        코디 #{outfit.outfitId} · {index + 1} / {outfits.length}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="lg"
          className="px-4 text-2xl"
          aria-label="이전 코디"
          disabled={index === 0}
          onClick={() => move(-1)}
        >
          ‹
        </Button>
        <Button size="md" disabled={!canApply} onClick={onApply}>
          코디 입기
        </Button>
        <Button
          variant="ghost"
          size="lg"
          className="px-4 text-2xl"
          aria-label="다음 코디"
          disabled={index === outfits.length - 1}
          onClick={() => move(1)}
        >
          ›
        </Button>
      </div>
      <ClothesStack clothesList={outfit.clothesList} className="mt-2" />
      {unavailable && (
        <p role="alert" className="m-0 mt-3 text-body-small text-fg-muted">
          판매 종료된 옷이 있어 입어볼 수 없어요.
        </p>
      )}
    </section>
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
