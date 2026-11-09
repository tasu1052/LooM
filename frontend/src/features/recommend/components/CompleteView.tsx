import { Button } from '../../../shared/ui/Button'
import { STEPS, type RecommendItem, type StepCategory } from '../types'
import { formatPrice } from '../../../shared/utils/formatPrice'

type Props = {
  selected: Partial<Record<StepCategory, RecommendItem>>
  steps: typeof STEPS
  isSaving: boolean
  onSaveOutfit: () => void
  onRestart: () => void
}

/** 완성 화면. 고른 단품 세로 배치 → [옷장에 담기] CLOSET-03 · [처음부터] */
export function CompleteView({ selected, steps, isSaving, onSaveOutfit, onRestart }: Props) {
  const picked = steps.filter((step) => selected[step.category])
  return (
    <section className="mx-auto flex w-full max-w-[1120px] flex-col gap-8">
      <div>
        <p className="font-mono text-label-mono uppercase text-fg-accent">Complete</p>
        <h1 className="mt-2 text-heading-section text-fg">오늘의 세트</h1>
      </div>
      <ol className="m-0 flex max-w-100 list-none flex-col gap-4 p-0">
        {picked.map((step) => {
          const item = selected[step.category]!
          return (
            <li key={step.category} className="flex items-center gap-4 border-b border-line pb-4">
              {item.imageUrl ? (
                <img src={item.imageUrl} alt="" className="h-18 w-14 shrink-0 object-cover" />
              ) : (
                <div aria-hidden className="h-18 w-14 shrink-0 bg-placeholder" />
              )}
              <div className="min-w-0">
                <p className="font-mono text-label-mono-small uppercase text-fg-muted">
                  {step.label}
                </p>
                <p className="mt-1 truncate text-ui-item-name text-fg">{item.name}</p>
                <p className="mt-0.5 text-body-small text-fg-secondary">
                  {formatPrice(item.price)}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onSaveOutfit} disabled={isSaving}>
          옷장에 담기
        </Button>
        <Button variant="secondary" onClick={onRestart} disabled={isSaving}>
          처음부터
        </Button>
      </div>
    </section>
  )
}
