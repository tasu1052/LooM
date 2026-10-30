import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { Select } from '../../../shared/ui/Select'
import { SITUATION_OPTIONS } from '../../../shared/types/preferences'
import { BUDGET_OPTIONS, SEASON_OPTIONS, type RecommendConditions } from '../types'

type Props = {
  value: RecommendConditions
  onChange: (next: RecommendConditions) => void
  onStart: () => void
}

/** 추천 홈. 상황 · 시즌 · 예산은 전부 선택 — 비우면 온보딩 취향으로 추천한다 (#28) */
export function ConditionForm({ value, onChange, onStart }: Props) {
  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault()
        onStart()
      }}
    >
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="text-ui-field-label text-fg">상황</legend>
        <div className="flex flex-wrap gap-2">
          {SITUATION_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              selected={value.situation === option.value}
              onClick={() =>
                onChange({
                  ...value,
                  situation: value.situation === option.value ? null : option.value,
                })
              }
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="text-ui-field-label text-fg">시즌</legend>
        <div className="flex flex-wrap gap-2">
          {SEASON_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              selected={value.season === option.value}
              onClick={() =>
                onChange({ ...value, season: value.season === option.value ? null : option.value })
              }
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <Select
        label="예산"
        className="max-w-60"
        value={value.budget ?? ''}
        onChange={(event) =>
          onChange({ ...value, budget: event.target.value ? Number(event.target.value) : null })
        }
      >
        <option value="">제한 없음</option>
        {BUDGET_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      <p className="text-body-small text-fg-muted">
        고르지 않은 조건은 온보딩에서 정한 취향으로 추천해요.
      </p>
      <Button type="submit" className="self-start">
        추천 시작
      </Button>
    </form>
  )
}
