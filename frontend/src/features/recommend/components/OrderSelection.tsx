import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { OrderSlot, type OrderSlotItem } from '../../../shared/ui/OrderSlot'
import { INITIAL_ORDER } from '../order'
import type { StepCategory } from '../types'

const PRESETS: StepCategory[][] = [
  ['TOP', 'BOTTOM', 'OUTER'],
  ['BOTTOM', 'TOP', 'OUTER'],
  ['OUTER', 'TOP', 'BOTTOM'],
]

type Props = {
  items: OrderSlotItem[]
  onChange: (items: OrderSlotItem[]) => void
  onStart: () => void
}

export function OrderSelection({ items, onChange, onStart }: Props) {
  const summary = items
    .filter((item) => !item.removed)
    .map((item) => item.label)
    .join(' → ')
  return (
    <section className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-0">
      <div className="flex flex-col justify-between gap-10 lg:min-h-[515px] lg:pr-12">
        <div>
          <p className="font-mono text-label-mono text-fg-accent uppercase">
            STEP BY STEP — 순서 정하기
          </p>
          <h1 className="mt-4 text-heading-page text-fg max-md:text-heading-panel">
            어떤 순서로 엮어볼까요?
          </h1>
          <p className="mt-4 text-body-default text-fg-muted">
            먼저 고른 옷을 기준으로 다음 옷을 추천해요.
            <br />
            슬롯을 끌거나 방향키로 움직여 가장 중요하게 생각하는 옷을 맨 위로 올려 주세요.
          </p>
        </div>
        <div>
          <p className="mb-3 text-body-caption text-fg-muted">자주 쓰는 순서</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const selected =
                preset.every((id, index) => items[index]?.id === id) &&
                !items.some((item) => item.removed)
              const label = preset
                .map((id) => INITIAL_ORDER.find((item) => item.id === id)!.label)
                .join(' → ')
              return (
                <Chip
                  key={label}
                  selected={selected}
                  onClick={() =>
                    onChange(
                      preset.map((id) => ({
                        ...items.find((item) => item.id === id)!,
                        removed: false,
                      })),
                    )
                  }
                >
                  {label}
                </Chip>
              )
            })}
          </div>
        </div>
      </div>
      <div className="border-t border-line-strong pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-9">
        <p className="font-mono text-label-mono text-fg-muted uppercase">Weaving order</p>
        <h2 className="mt-2 mb-6 text-heading-sub text-fg">엮는 중인 세트</h2>
        <OrderSlot
          items={items}
          onReorder={onChange}
          onToggle={(id) =>
            onChange(
              items.map((item) => (item.id === id ? { ...item, removed: !item.removed } : item)),
            )
          }
        />
        <p className="mt-6 mb-4 text-body-caption text-fg-muted" aria-live="polite">
          {summary}
        </p>
        <Button fullWidth onClick={onStart}>
          이 순서로 추천 시작 →
        </Button>
      </div>
    </section>
  )
}
