import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getProfile } from '../features/mypage/api'
import {
  BUDGET_OPTIONS,
  SEASON_OPTIONS,
  type RecommendConditions,
} from '../features/recommend/types'
import { SITUATION_OPTIONS } from '../shared/types/preferences'
import { getCachedDisplayName } from '../shared/auth/displayName'
import { MorphWord } from './home/MorphWord'

/** 첫 방문에 이름을 기다리는 최대 시간. 넘으면 이름 없이 먼저 보여주고, 이름이 오면 채운다 */
const NAME_WAIT_MS = 1200

/** "MONDAY, NOVEMBER 9" — 대문자는 CSS 가 바꾼다 */
const todayLabel = () =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(
    new Date(),
  )

type OptionRowProps<T extends string | number> = {
  label: string
  legend: string
  options: { label: string; value: T }[]
  value: T | null
  onChange: (value: T | null) => void
  /** 라벨 아래 작은 안내 (예: 예산은 세트 합계가 아니라 옷 한 벌 기준) */
  note?: string
}

/** 조건 한 줄 (Figma 04b): 왼쪽 모노 라벨 · 선택지(고르면 인디고 점 + 굵게) · 오른쪽 지우기 또는 안내 */
function OptionRow<T extends string | number>({
  label,
  legend,
  options,
  value,
  onChange,
  note,
}: OptionRowProps<T>) {
  return (
    // 모바일: 1줄 = 라벨 + 지우기, 2줄 = 선택지. 데스크톱: 라벨 · 선택지 · 지우기/안내 한 줄
    <fieldset className="m-0 flex flex-wrap items-center gap-x-6 gap-y-3 border-0 border-b border-solid border-line-subtle px-0 py-[18px]">
      <legend className="sr-only">{note ? `${legend} (${note})` : legend}</legend>
      <span className="flex w-[110px] shrink-0 flex-col gap-1 max-md:w-auto max-md:flex-1 max-md:flex-row max-md:items-baseline max-md:gap-2">
        <span aria-hidden className="font-mono text-label-mono uppercase text-fg-muted">
          {label}
        </span>
        {note && (
          <span aria-hidden className="text-body-micro text-fg-muted">
            {note}
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-wrap items-center gap-x-12 gap-y-2 max-md:order-2 max-md:basis-full max-md:gap-x-5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(value === option.value ? null : option.value)}
            className="inline-flex items-center gap-2 border-0 bg-transparent p-0 text-body-lead text-fg-muted transition-colors hover:text-fg aria-pressed:text-title-large aria-pressed:text-fg max-md:text-[16px] max-md:aria-pressed:text-[16px]"
          >
            {value === option.value && (
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent" />
            )}
            {option.label}
          </button>
        ))}
      </span>
      {value === null ? (
        <span className="text-body-micro text-fg-muted max-md:hidden">고르면 더 맞춰 드려요</span>
      ) : (
        <button
          type="button"
          aria-label={`${legend} 지우기`}
          onClick={() => onChange(null)}
          className="border-0 bg-transparent p-0 text-body-micro text-fg-muted hover:text-fg max-md:order-1"
        >
          지우기
        </button>
      )}
    </fieldset>
  )
}

export default function HomePage({ preview = false }: { preview?: boolean }) {
  // null = 아직 모름. 같은 탭에서 받아 둔 이름이 있으면 그것으로 바로 그린다 (displayName)
  const [name, setName] = useState<string | null>(() => (preview ? '지수' : getCachedDisplayName()))
  const [today] = useState(todayLabel)
  const [conditions, setConditions] = useState<RecommendConditions>({
    situation: null,
    season: null,
    budget: null,
  })
  useEffect(() => {
    if (preview) return
    const controller = new AbortController()
    // 이름이 늦으면(느린 네트워크) 문장이 계속 비어 보이지 않게 일정 시간 뒤 이름 없이 먼저 보여준다
    const giveUp = window.setTimeout(() => setName((prev) => prev ?? ''), NAME_WAIT_MS)
    getProfile(controller.signal)
      .then((profile) => setName(profile.username))
      // 이름을 못 받아도 문장은 보여준다 (이름 없이)
      .catch(() => {
        if (!controller.signal.aborted) setName((prev) => prev ?? '')
      })
      .finally(() => window.clearTimeout(giveUp))
    return () => {
      window.clearTimeout(giveUp)
      controller.abort()
    }
  }, [preview])
  // 이름이 오기 전에는 문장을 투명하게 두고 자리만 잡는다 → 이름이 끼어들며 튀지 않고 한 번에 나타난다
  const pending = name === null
  const situation = SITUATION_OPTIONS.find((option) => option.value === conditions.situation)?.label
  const season = SEASON_OPTIONS.find((option) => option.value === conditions.season)?.label
  const budget = BUDGET_OPTIONS.find((option) => option.value === conditions.budget)?.label
  const look = [season, situation].filter(Boolean).join(' ')
  const nothingPicked = !situation && !season && !budget
  return (
    <section className="home-page mx-auto flex max-w-6xl flex-col gap-12 max-md:gap-8">
      <div className="home-intro mx-auto w-full max-w-[1120px] max-md:pt-5 max-md:pb-8">
        <p className="m-0 mb-7 font-mono text-label-mono uppercase text-fg-muted">{today}</p>
        {/* 고른 값은 인디고 밑줄. 값이 바뀌면 폭 · 밑줄 · 글자가 함께 움직인다 (MorphWord).
            움직이는 글자는 화면용이고, 스크린리더는 완성된 문장 하나를 읽는다 */}
        <h1
          aria-busy={pending || undefined}
          data-pending={pending || undefined}
          className="mb-11 text-[54px] leading-[1.3] font-bold tracking-[-0.04em] text-fg transition-opacity duration-300 data-[pending]:opacity-0 max-md:text-[30px]"
        >
          <span className="sr-only">
            {name && `${name}님, `}오늘은 {look || '어떤'} 룩을 {budget && `${budget}에서 `}
            엮어볼까요?
          </span>
          <span aria-hidden>
            {name && `${name}님, `}오늘은 <MorphWord text={look || '어떤'} underline={!!look} />{' '}
            룩을
            <br />
            <span className="home-morph-gap" style={{ marginRight: budget ? '0.25em' : 0 }}>
              <MorphWord text={budget ? `${budget}에서` : ''} underline={!!budget} />
            </span>
            엮어볼까요?
          </span>
        </h1>
        <div className="border-0 border-t border-solid border-line-subtle">
          <OptionRow
            label="Occasion"
            legend="상황"
            options={SITUATION_OPTIONS}
            value={conditions.situation}
            onChange={(situation) => setConditions({ ...conditions, situation })}
          />
          <OptionRow
            label="Budget"
            legend="예산"
            // 예산은 RECOM-01 에서 옷 한 벌 가격 상한이다. 단계별 세트의 합계로 오해하지 않게 적어 둔다
            note="옷 한 벌 기준"
            options={BUDGET_OPTIONS}
            value={conditions.budget}
            onChange={(budget) => setConditions({ ...conditions, budget })}
          />
          <OptionRow
            label="Season"
            legend="시즌"
            options={SEASON_OPTIONS}
            value={conditions.season}
            onChange={(season) => setConditions({ ...conditions, season })}
          />
        </div>
        <p
          className="m-0 mt-6 text-body-micro text-fg-muted transition-opacity duration-300 data-[hidden]:opacity-0"
          data-hidden={!nothingPicked || pending || undefined}
          aria-hidden={!nothingPicked || pending}
        >
          고르지 않아도 {name ? `${name}님의` : '나의'} 취향 실타래로 바로 추천해요
        </p>
      </div>
      <div className="home-cards grid grid-cols-1 border-0 border-t border-solid border-line-strong md:grid-cols-[1fr_2px_1fr]">
        {/* 단벌 추천 (S15P31A104-151): 같은 조건으로 단벌 모드 추천 */}
        <Link
          to="/recommend"
          state={{ conditions, mode: 'single' }}
          className="home-card flex flex-col justify-between gap-6 px-14 pt-10 pb-8 text-fg no-underline max-md:border-b max-md:border-solid max-md:border-line-subtle max-md:p-6"
        >
          <span className="block font-display text-display-kicker italic">01 — Single</span>
          <span className="flex items-end justify-between gap-6">
            <span className="flex flex-col gap-1.5">
              <span className="text-heading-card max-md:text-heading-panel">단벌 추천</span>
              <span className="text-body-small text-fg-muted">마음에 드는 한 벌을 찾기</span>
            </span>
            <span aria-hidden className="home-card-arrow text-ui-arrow">
              →
            </span>
          </span>
        </Link>
        <span aria-hidden className="bg-accent max-md:hidden" />
        <Link
          to="/recommend"
          state={{ conditions }}
          className="home-card flex flex-col justify-between gap-6 bg-inverse px-14 pt-10 pb-8 text-fg-inverse no-underline max-md:p-6"
        >
          <span className="block font-display text-display-kicker italic">02 — Step by step</span>
          <span className="flex items-end justify-between gap-6">
            <span className="flex flex-col gap-1.5">
              <span className="text-heading-card max-md:text-heading-panel">단계별 세트 추천</span>
              <span className="text-body-small text-fg-inverse-muted">
                내가 정한 순서대로 한 세트를 엮기
              </span>
            </span>
            <span aria-hidden className="home-card-arrow text-ui-arrow">
              →
            </span>
          </span>
        </Link>
      </div>
    </section>
  )
}
