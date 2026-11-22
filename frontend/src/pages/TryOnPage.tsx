import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { OutfitPicker } from '../features/tryon/components/OutfitPicker'
import { TryOnStage } from '../features/tryon/components/TryOnStage'
import { useTryOn } from '../features/tryon/useTryOn'
import type { OutfitResponse } from '../features/outfit/types'

/**
 * /try-on?outfitId= — 코디를 고르고 웹캠으로 입어본다 (spec/05, S15P31A104-62).
 * 09 실시간 착장 리디자인: 제목 영역 + 왼쪽 카메라 · 오른쪽 380px 코디 고르기 (S15P31A104-189)
 */
export default function TryOnPage() {
  const [params, setParams] = useSearchParams()
  const [outfit, setOutfit] = useState<OutfitResponse | null>(null)
  const { state, cameraOn, cameraOff, start, stop, sendOutfit } = useTryOn()
  const wanted = Number(params.get('outfitId'))

  // ‹ › 는 보는 코디만 바꾼다. 적용은 [이 코디 입기] (S15P31A104-153)
  const select = useCallback(
    (next: OutfitResponse) => {
      setOutfit(next)
      setParams({ outfitId: String(next.outfitId) }, { replace: true })
    },
    [setParams],
  )
  const inSession =
    state.phase === 'connecting' || state.phase === 'waiting' || state.phase === 'live'
  // 판매 종료 단품이 든 코디는 입히지 않는다 (S15P31A104-179, OUT-TC-09)
  const unavailable =
    outfit !== null && Object.values(outfit.clothesList).some((item) => !item.available)
  const wearing = outfit !== null && state.appliedId === outfit.outfitId
  const canApply = outfit !== null && !unavailable && inSession && !state.applying && !wearing
  const onLoaded = useCallback(
    (outfits: OutfitResponse[]) => {
      const initial = outfits.find((o) => o.outfitId === wanted) ?? outfits[0]
      if (initial) select(initial)
    },
    [select, wanted],
  )

  return (
    <div className="tryon-page flex flex-col">
      <header className="flex flex-col gap-2 pb-7">
        <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-fg-accent uppercase">
          Live try-on
        </span>
        <h1 className="m-0 text-[40px] leading-tight font-bold tracking-[-0.04em] text-fg">
          실시간 착장
        </h1>
      </header>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <TryOnStage
          state={state}
          canStart={outfit !== null && !unavailable}
          onCameraOn={() => void cameraOn()}
          onCameraOff={cameraOff}
          onStart={() => start(outfit)}
          onStop={stop}
        />
        <OutfitPicker
          selectedId={outfit?.outfitId ?? null}
          onSelect={select}
          onLoaded={onLoaded}
          canApply={canApply}
          wearing={wearing}
          unavailable={unavailable}
          onApply={() => outfit && void sendOutfit(outfit)}
        />
      </div>
    </div>
  )
}
