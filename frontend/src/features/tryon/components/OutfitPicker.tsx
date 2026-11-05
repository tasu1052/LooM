import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { cn } from '../../../shared/utils/cn'
import { listOutfits } from '../../outfit/api'
import { ClothesStack } from '../../outfit/components/ClothesStack'
import type { OutfitResponse } from '../../outfit/types'

type Props = {
  selectedId: number | null
  onSelect: (outfit: OutfitResponse) => void
  /** 첫 로드 후 목록을 알려준다 (?outfitId 로 초기 선택) */
  onLoaded?: (outfits: OutfitResponse[]) => void
}

/** 오른쪽 코디 목록 (OUTFIT-02). 고르면 착장 대상 교체 — 서버 호출 없음 */
export function OutfitPicker({ selectedId, onSelect, onLoaded }: Props) {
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
        <Link to="/outfits/new" className="no-underline">
          <Button size="md">코디 만들기</Button>
        </Link>
      </div>
    )
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="코디 목록">
      {outfits.map((outfit) => {
        const selected = outfit.outfitId === selectedId
        return (
          <li key={outfit.outfitId}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(outfit)}
              className={cn(
                'w-full cursor-pointer border p-3 text-left transition-colors duration-(--dur-fast) ease-out',
                selected
                  ? 'border-line-strong bg-sunken'
                  : 'border-line bg-surface hover:bg-sunken',
              )}
            >
              <p className="font-mono text-label-mono-small uppercase text-fg-muted">
                코디 #{outfit.outfitId}
              </p>
              <ClothesStack clothesList={outfit.clothesList} className="mt-2" />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
