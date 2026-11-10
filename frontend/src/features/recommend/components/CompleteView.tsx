import { FIT_OPTIONS } from '../../onboarding/model/options'
import { SITUATION_OPTIONS, topStyleLabels } from '../../../shared/types/preferences'
import { Button } from '../../../shared/ui/Button'
import { formatPrice } from '../../../shared/utils/formatPrice'
import {
  BUDGET_OPTIONS,
  SEASON_OPTIONS,
  STEPS,
  type RecommendConditions,
  type RecommendItem,
  type RecommendProfile,
  type StepCategory,
} from '../types'

type Props = {
  selected: Partial<Record<StepCategory, RecommendItem>>
  steps: typeof STEPS
  conditions: RecommendConditions
  /** 추천에 쓰인 내 프로필 (응답 context). 없으면 취향 · 핏 칩을 빼고 조건만 보여준다 */
  profile: RecommendProfile | null
  isSaving: boolean
  onSaveOutfit: () => void
  /** 세트를 옷장에 담았다 — 담기 버튼을 잠그고 아래에 [옷장으로 이동하기] 를 보여준다 */
  saved: boolean
  onGoCloset: () => void
  onRestart: () => void
}

/**
 * 완성 화면 — 엮은 세트를 한 벌로 크게 보여준다. 단계 화면과 같은 틀(왼쪽 본문 · 오른쪽 패널)을 써서
 * 고르던 패널이 그대로 "다 엮인" 상태로 끝나는 느낌을 준다. [옷장에 담기] CLOSET-03 · [처음부터]
 */
export function CompleteView({
  selected,
  steps,
  conditions,
  profile,
  isSaving,
  onSaveOutfit,
  saved,
  onGoCloset,
  onRestart,
}: Props) {
  const picked = steps.filter((step) => selected[step.category])
  const total = picked.reduce((sum, step) => sum + Number(selected[step.category]!.price), 0)
  const situation = SITUATION_OPTIONS.find((o) => o.value === conditions.situation)?.label
  const season = SEASON_OPTIONS.find((o) => o.value === conditions.season)?.label
  const budget = BUDGET_OPTIONS.find((o) => o.value === conditions.budget)?.label
  const fit = FIT_OPTIONS.find((o) => o.value === profile?.personalFit)?.label
  // 추천 기준: 내 취향 상위 2개 · 핏 · 고른 조건
  const criteria = [...topStyleLabels(profile?.styles, 2), fit, situation, season, budget].filter(
    (label): label is string => !!label,
  )
  return (
    <section className="weave-layout mx-auto grid w-full max-w-[1328px] gap-10">
      <div className="weave-main flex min-w-0 flex-col gap-8">
        <div className="relative">
          <button
            type="button"
            onClick={onRestart}
            disabled={isSaving}
            className="absolute right-0 bottom-0 border-0 bg-transparent p-0 text-body-small text-fg-secondary underline underline-offset-4 hover:text-fg-accent max-md:static max-md:mb-4"
          >
            처음부터 다시 엮기
          </button>
          <p className="m-0 font-mono text-label-mono uppercase text-fg-accent">
            Complete · {picked.length} pieces
          </p>
          <h1 className="m-0 mt-3 text-heading-page text-fg max-md:text-heading-panel">
            오늘의 세트
          </h1>
          <p className="m-0 mt-3 text-body-default text-fg-muted">
            {picked.length}벌을 한 세트로 엮었어요 · 합계 {formatPrice(String(total))}
          </p>
        </div>
        {/* 고른 순서대로 나란히 — 한 벌이 어떻게 이어지는지 한눈에 보이게 */}
        <ol className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-8 border-0 border-t border-solid border-line-strong p-0 pt-6 md:grid-cols-3">
          {picked.map((step, index) => {
            const item = selected[step.category]!
            return (
              <li key={step.category} className="flex min-w-0 flex-col gap-3">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="aspect-4/5 w-full object-cover"
                  />
                ) : (
                  <div aria-hidden className="aspect-4/5 w-full bg-placeholder" />
                )}
                <div className="min-w-0">
                  <p className="m-0 font-mono text-label-mono-small uppercase text-fg-muted">
                    {String(index + 1).padStart(2, '0')} · {step.category} · {step.label}
                  </p>
                  <p className="m-0 mt-1.5 truncate text-ui-item-name text-fg">{item.name}</p>
                  <p className="m-0 mt-1 text-body-small text-fg-secondary">
                    {item.available ? formatPrice(item.price) : '판매 종료'}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
      {/* 오른쪽: 이 세트가 어떤 기준으로 엮였는지 · 담기 / 옷장으로 이동.
          .weave-panel 은 직접 자식마다 sticky 를 거니 내용을 한 덩어리로 감싼다 (안 감싸면 스크롤 때 서로 겹친다).
          덩어리 높이를 보이는 패널 높이(화면 - 네비 - 위아래 44px)로 맞춰 버튼 묶음이 바닥에 붙게 한다 */}
      <aside aria-label="엮은 세트" className="weave-panel">
        <div className="flex flex-col lg:min-h-[calc(100svh-var(--nav-height)-88px)]">
          <p className="m-0 font-mono text-label-mono uppercase text-fg-muted">Woven set</p>
          {criteria.length > 0 && (
            <>
              <p className="m-0 mt-6 text-body-caption text-fg-muted">추천 기준</p>
              <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-2 p-0">
                {criteria.map((label) => (
                  <li
                    key={label}
                    className="border border-solid border-line px-3 py-1.5 text-body-small text-fg"
                  >
                    {label}
                  </li>
                ))}
              </ul>
            </>
          )}
          <dl className="m-0 mt-6 border-0 border-t border-solid border-line-subtle">
            {[
              ['구성', `${picked.length} pieces`],
              ['상황', situation ?? '조건 없음'],
              ['합계', formatPrice(String(total))],
            ].map(([term, value]) => (
              <div
                key={term}
                className="flex items-center justify-between border-0 border-b border-solid border-line-subtle py-4"
              >
                <dt className="text-body-default text-fg-muted">{term}</dt>
                <dd className="m-0 text-ui-item-name text-fg uppercase">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-col gap-3 lg:mt-auto lg:pt-10">
            <Button size="lg" fullWidth onClick={onSaveOutfit} disabled={isSaving || saved}>
              {saved ? '옷장에 담았어요' : '옷장에 세트로 담기'}
            </Button>
            {saved && (
              <Button variant="secondary" size="lg" fullWidth onClick={onGoCloset}>
                옷장으로 이동하기
              </Button>
            )}
            <p className="m-0 text-center text-body-caption text-fg-muted">
              세트와 구성 단품이 함께 옷장에 담겨요
            </p>
          </div>
        </div>
      </aside>
    </section>
  )
}
