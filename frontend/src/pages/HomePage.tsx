import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getProfile } from '../features/mypage/api'
import {
  BUDGET_OPTIONS,
  SEASON_OPTIONS,
  type RecommendConditions,
} from '../features/recommend/types'
import { SITUATION_OPTIONS } from '../shared/types/preferences'

export default function HomePage({ preview = false }: { preview?: boolean }) {
  const [name, setName] = useState(preview ? '지수' : '')
  const [conditions, setConditions] = useState<RecommendConditions>({
    situation: null,
    season: null,
    budget: null,
  })
  useEffect(() => {
    if (preview) return
    const controller = new AbortController()
    getProfile(controller.signal)
      .then((profile) => setName(profile.username))
      .catch(() => {})
    return () => controller.abort()
  }, [preview])
  const situation = SITUATION_OPTIONS.find((option) => option.value === conditions.situation)?.label
  const season = SEASON_OPTIONS.find((option) => option.value === conditions.season)?.label
  const budget = BUDGET_OPTIONS.find((option) => option.value === conditions.budget)?.label
  const look = [season, situation].filter(Boolean).join(' ')
  return (
    <section className="home-page mx-auto flex max-w-6xl flex-col gap-12">
      <div className="home-intro mx-auto w-full max-w-5xl py-20 max-md:pt-5 max-md:pb-8">
        <h1 className="mb-10 text-heading-page text-fg max-md:text-heading-panel">
          {name && `${name}님, `}오늘은 {look ? `${look} 룩을` : '어떤 룩을'}
          <br />
          {budget ? `${budget}에서` : '나만의 취향으로'} 엮어볼까요?
        </h1>
        <fieldset className="m-0 flex flex-wrap items-center gap-x-6 gap-y-3 border-0 border-t border-solid border-line-subtle py-5">
          <legend className="sr-only">상황</legend>
          <span aria-hidden className="w-20 font-mono text-label-mono uppercase text-fg-muted">
            Occasion
          </span>
          {SITUATION_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={conditions.situation === option.value}
              onClick={() =>
                setConditions({
                  ...conditions,
                  situation: conditions.situation === option.value ? null : option.value,
                })
              }
              className="border-0 bg-transparent p-0 text-body-small text-fg-secondary aria-pressed:font-bold aria-pressed:text-fg"
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setConditions({ ...conditions, situation: null })}
            className="ml-auto border-0 bg-transparent p-0 text-body-caption text-fg-muted"
          >
            상황 지우기
          </button>
        </fieldset>
        <fieldset className="m-0 flex flex-wrap items-center gap-x-6 gap-y-3 border-0 border-y border-solid border-line-subtle py-5">
          <legend className="sr-only">예산</legend>
          <span aria-hidden className="w-20 font-mono text-label-mono uppercase text-fg-muted">
            Budget
          </span>
          {BUDGET_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={conditions.budget === option.value}
              onClick={() =>
                setConditions({
                  ...conditions,
                  budget: conditions.budget === option.value ? null : option.value,
                })
              }
              className="border-0 bg-transparent p-0 text-body-small text-fg-secondary aria-pressed:font-bold aria-pressed:text-fg"
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setConditions({ ...conditions, budget: null })}
            className="ml-auto border-0 bg-transparent p-0 text-body-caption text-fg-muted"
          >
            예산 지우기
          </button>
        </fieldset>
        <fieldset className="m-0 flex flex-wrap items-center gap-x-6 gap-y-3 border-0 border-b border-solid border-line-subtle py-5">
          <legend className="sr-only">시즌</legend>
          <span aria-hidden className="w-20 font-mono text-label-mono uppercase text-fg-muted">
            Season
          </span>
          {SEASON_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={conditions.season === option.value}
              onClick={() =>
                setConditions({
                  ...conditions,
                  season: conditions.season === option.value ? null : option.value,
                })
              }
              className="border-0 bg-transparent p-0 text-body-small text-fg-secondary aria-pressed:font-bold aria-pressed:text-fg"
            >
              {option.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setConditions({ ...conditions, season: null })}
            className="ml-auto border-0 bg-transparent p-0 text-body-caption text-fg-muted"
          >
            시즌 지우기
          </button>
        </fieldset>
      </div>
      <div className="grid grid-cols-1 border-t border-line-strong md:grid-cols-2">
        <Link
          to="/recommend"
          state={{ conditions, mode: 'single' }}
          className="flex items-end justify-between gap-6 border-line-subtle p-10 text-fg no-underline max-md:border-b max-md:p-6 md:border-r"
        >
          <span>
            <span className="block font-display text-display-kicker italic">01 — Single</span>
            <span className="mt-2 block text-heading-panel">단벌 추천</span>
            <span className="mt-2 block text-body-small text-fg-secondary">
              마음에 드는 옷을 한 벌씩 찾아보세요
            </span>
          </span>
          <span aria-hidden className="text-ui-arrow">
            →
          </span>
        </Link>
        <Link
          to="/recommend"
          state={{ conditions }}
          className="flex items-end justify-between gap-6 bg-inverse p-10 text-fg-inverse no-underline max-md:p-6"
        >
          <span>
            <span className="block font-display text-display-kicker italic">02 — Step by step</span>
            <span className="mt-2 block text-heading-panel">단계별 세트 추천</span>
            <span className="mt-2 block text-body-small text-fg-inverse-muted">
              선택한 조건으로 나에게 어울리는 옷을 찾아보세요
            </span>
          </span>
          <span aria-hidden className="text-ui-arrow">
            →
          </span>
        </Link>
      </div>
    </section>
  )
}
