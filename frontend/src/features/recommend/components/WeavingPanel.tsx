import { Button } from '../../../shared/ui/Button'
import { OutfitSlot } from '../../../shared/ui/OutfitSlot'
import type { RecommendItem, STEPS, StepCategory } from '../types'

type Step = (typeof STEPS)[number]

type Props = {
  steps: Step[]
  /** 지금 고르는 단계 */
  index: number
  /** 앞 단계에서 확정한 옷 */
  selected: Partial<Record<StepCategory, RecommendItem>>
  /** 이번 단계에서 고른(아직 확정 전) 옷 */
  picked: RecommendItem | null
  onUnpick: () => void
  onNext: () => void
  /** 선택 단계(아우터 등)만 */
  onSkip?: () => void
  /** 받아 둔 후보가 8개보다 많을 때만 (#96) */
  onShowOthers?: () => void
}

/**
 * 엮는 중인 세트 (Figma 06 단계별 세트 추천 · Weaving Panel).
 * 앞 단계에서 고른 옷 → 지금 고르는 칸 → 남은 단계를 실처럼 이어 보여주고, 다음 단계로 넘기는 버튼을 둔다.
 */
export function WeavingPanel({
  steps,
  index,
  selected,
  picked,
  onUnpick,
  onNext,
  onSkip,
  onShowOthers,
}: Props) {
  const current = steps[index]
  const last = index === steps.length - 1
  return (
    <aside aria-label="엮는 중인 세트" className="flex flex-col">
      <p className="m-0 font-mono text-label-mono uppercase text-fg-muted">Weaving</p>
      <h2 className="m-0 mt-2.5 text-heading-sub text-fg">엮는 중인 세트</h2>
      <ol className="m-0 mt-6 flex list-none flex-col p-0">
        {steps.map((step, i) => {
          const connector = i < steps.length - 1
          const label = `${step.category} · ${step.label}`
          if (i < index) {
            const item = selected[step.category]
            return (
              <li key={step.category}>
                {item ? (
                  <OutfitSlot
                    state="filled"
                    category={label}
                    item={item.name}
                    src={item.imageUrl}
                    alt={item.name}
                    showConnector={connector}
                  />
                ) : (
                  <OutfitSlot
                    state="next"
                    category={label}
                    item="건너뜀"
                    alt=""
                    showConnector={connector}
                  />
                )}
              </li>
            )
          }
          if (i === index)
            return (
              <li key={step.category} aria-current="step">
                <OutfitSlot
                  state={picked ? 'current' : 'empty-current'}
                  category={`${step.category} · 고르는 중`}
                  item={picked?.name ?? `${step.label}를 골라주세요`}
                  src={picked?.imageUrl}
                  alt={picked?.name ?? ''}
                  onClear={picked ? onUnpick : undefined}
                  showConnector={connector}
                />
              </li>
            )
          return (
            <li key={step.category}>
              <OutfitSlot
                state="next"
                category={label}
                item="다음 단계"
                alt=""
                showConnector={connector}
              />
            </li>
          )
        })}
      </ol>
      <Button size="lg" fullWidth className="mt-8" disabled={!picked} onClick={onNext}>
        {picked
          ? `이 ${current.label}로 ${last ? '완성' : '다음'} →`
          : `${current.label}를 골라주세요`}
      </Button>
      {onSkip && (
        <Button variant="secondary" size="md" fullWidth className="mt-3" onClick={onSkip}>
          건너뛰기
        </Button>
      )}
      {onShowOthers && (
        <Button variant="ghost" size="md" className="mt-2 self-center" onClick={onShowOthers}>
          다른 추천 보기
        </Button>
      )}
    </aside>
  )
}
