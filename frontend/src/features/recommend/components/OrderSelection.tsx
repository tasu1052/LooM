import { Button } from '../../../shared/ui/Button'
import type { OrderSlotItem } from '../../../shared/ui/OrderSlot'
import { cn } from '../../../shared/utils/cn'
import { INITIAL_ORDER } from '../order'
import type { StepCategory } from '../types'
import { OrderThreadList } from './OrderThreadList'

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

/**
 * 06-0 세트 추천 · 순서 정하기 (step-order-split 확정안). 왼쪽 안내 · 자주 쓰는 순서 · 시작 버튼, 오른쪽 실로 엮인 순서 리스트.
 * 두 열이 360px 미만이 되면 왼쪽 → 오른쪽 순으로 세로로 쌓인다
 */
export function OrderSelection({ items, onChange, onStart }: Props) {
  const summary = items
    .filter((item) => !item.removed)
    .map((item) => item.label)
    .join(' → ')
  return (
    <section className="mx-auto grid w-full max-w-[1312px] grid-cols-[repeat(auto-fit,minmax(min(100%,360px),1fr))] items-stretch gap-[clamp(32px,6vw,96px)] md:min-h-[calc(100svh-var(--nav-height)-112px)]">
      <div className="flex min-w-0 flex-col gap-10">
        <p className="m-0 flex items-baseline gap-2.5">
          <span className="font-display text-[22px] text-fg-accent italic">Step by step</span>
          <span className="text-[13px] font-semibold text-[#555]">순서 정하기</span>
        </p>
        <div className="flex flex-col gap-4">
          <h1 className="m-0 text-[clamp(26px,2.9vw,44px)] leading-[1.15] font-bold tracking-[-0.04em] whitespace-nowrap text-fg">
            어떤 순서로 엮어볼까요?
          </h1>
          <p className="m-0 max-w-[440px] text-[15px] leading-[1.7] break-keep text-[#666]">
            먼저 고른 옷을 기준으로 다음 옷을 추천해요. 실을 끌어 가장 중요한 옷을 맨 위에 두세요.
          </p>
        </div>
        <div>
          <p className="m-0 mb-3 text-[13px] text-fg-muted">자주 쓰는 순서</p>
          <ul className="m-0 list-none border-0 border-t border-solid border-[#e2e2e2] p-0">
            {PRESETS.map((preset) => {
              const selected =
                preset.every((id, index) => items[index]?.id === id) &&
                !items.some((item) => item.removed)
              const label = preset
                .map((id) => INITIAL_ORDER.find((item) => item.id === id)!.label)
                .join(' → ')
              return (
                <li key={label} className="border-0 border-b border-solid border-[#e2e2e2]">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChange(
                        preset.map((id) => ({
                          ...items.find((item) => item.id === id)!,
                          removed: false,
                        })),
                      )
                    }
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between border-0 bg-transparent px-1 py-4 text-left text-[15px]',
                      selected ? 'font-bold text-fg' : 'font-normal text-fg-muted hover:text-fg',
                    )}
                  >
                    {label}
                    {selected && <span aria-hidden className="size-2 rounded-full bg-accent" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="mt-auto flex flex-col gap-4">
          <div>
            <p className="m-0 font-mono text-[11px] font-medium tracking-[0.12em] text-[#999] uppercase">
              Weaving order
            </p>
            <p className="m-0 mt-2 text-[20px] font-semibold text-fg" aria-live="polite">
              {summary}
            </p>
          </div>
          <Button
            fullWidth
            className="h-auto py-[18px] text-[15px] font-semibold"
            onClick={onStart}
          >
            이 순서로 추천 시작 →
          </Button>
        </div>
      </div>
      <OrderThreadList
        items={items}
        onReorder={onChange}
        onToggle={(id) =>
          onChange(
            items.map((item) => (item.id === id ? { ...item, removed: !item.removed } : item)),
          )
        }
      />
    </section>
  )
}
