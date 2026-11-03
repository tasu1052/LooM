import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { listOutfits } from '../api'
import type { OutfitResponse } from '../types'
import { ClothesStack } from './ClothesStack'

/** OUTFIT-02 코디 목록. 카드 → 상세, [코디 만들기] → /outfits/new */
export function OutfitList() {
  const [outfits, setOutfits] = useState<OutfitResponse[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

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

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-body-small text-fg-muted">
          옷장 단벌을 조합해 만든 착장 프리셋이에요. 입어보기는 코디만 할 수 있어요.
        </p>
        <Link to="/outfits/new" className="no-underline">
          <Button size="md">코디 만들기</Button>
        </Link>
      </div>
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
          아직 코디가 없어요. 첫 코디를 만들어보세요.
        </p>
      )}
      {outfits !== null && outfits.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
          {outfits.map((outfit) => (
            <li key={outfit.outfitId} className="border border-line p-4">
              <Link
                to={`/outfits/${outfit.outfitId}`}
                aria-label={`코디 ${outfit.outfitId} 상세`}
                className="block no-underline"
              >
                <p className="font-mono text-label-mono uppercase text-fg-accent">
                  Outfit {outfit.outfitId}
                  {outfit.closetOutfitId !== null && (
                    <span className="ml-2 text-fg-muted">· 세트에서</span>
                  )}
                </p>
                <ClothesStack clothesList={outfit.clothesList} className="mt-4" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
