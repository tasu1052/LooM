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
  const { state, start, stop, sendOutfit } = useTryOn()
  const wanted = Number(params.get('outfitId'))

  const select = useCallback(
    (next: OutfitResponse) => {
      setOutfit(next)
      setParams({ outfitId: String(next.outfitId) }, { replace: true })
      void sendOutfit(next)
    },
    [sendOutfit, setParams],
  )
  const onLoaded = useCallback(
    (outfits: OutfitResponse[]) => {
      const initial = outfits.find((o) => o.outfitId === wanted) ?? outfits[0]
      if (initial) select(initial)
    },
    [select, wanted],
  )

  return (
    <PageFrame title="실시간 착장">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <TryOnStage
          state={state}
          canStart={outfit !== null}
          onStart={() => void start(outfit)}
          onStop={stop}
        />
        <aside className="flex flex-col gap-3">
          <h2 className="m-0 text-ui-item-name text-fg">코디 고르기</h2>
          <OutfitPicker
            selectedId={outfit?.outfitId ?? null}
            onSelect={select}
            onLoaded={onLoaded}
          />
        </aside>
      </div>
    </PageFrame>
  )
}
