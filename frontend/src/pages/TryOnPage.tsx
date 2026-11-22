import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import { OutfitPicker } from '../features/tryon/components/OutfitPicker'
import { TryOnStage } from '../features/tryon/components/TryOnStage'
import { useTryOn } from '../features/tryon/useTryOn'
import type { OutfitResponse } from '../features/outfit/types'
import { PageFrame } from '../shared/ui/PageFrame'

/** /try-on?outfitId= — 코디를 고르고 웹캠으로 입어본다 (spec/05, S15P31A104-62) */
export default function TryOnPage() {
  const [params, setParams] = useSearchParams()
  const [outfit, setOutfit] = useState<OutfitResponse | null>(null)
  const { state, cameraOn, cameraOff, start, stop, sendOutfit } = useTryOn()
  const wanted = Number(params.get('outfitId'))

  // ‹ › 는 보는 코디만 바꾼다. 적용은 [코디 입기] (S15P31A104-153)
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
  const canApply =
    outfit !== null &&
    !unavailable &&
    inSession &&
    !state.applying &&
    state.appliedId !== outfit.outfitId
  const onLoaded = useCallback(
    (outfits: OutfitResponse[]) => {
      const initial = outfits.find((o) => o.outfitId === wanted) ?? outfits[0]
      if (initial) select(initial)
    },
    [select, wanted],
  )

  return (
    <PageFrame title="실시간 착장" wide>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <TryOnStage
          state={state}
          canStart={outfit !== null && !unavailable}
          onCameraOn={() => void cameraOn()}
          onCameraOff={cameraOff}
          onStart={() => start(outfit)}
          onStop={stop}
        />
        <aside className="flex flex-col gap-3">
          <h2 className="m-0 text-ui-item-name text-fg">코디 고르기</h2>
          <OutfitPicker
            selectedId={outfit?.outfitId ?? null}
            onSelect={select}
            onLoaded={onLoaded}
            canApply={canApply}
            unavailable={unavailable}
            onApply={() => outfit && void sendOutfit(outfit)}
          />
        </aside>
      </div>
    </PageFrame>
  )
}
