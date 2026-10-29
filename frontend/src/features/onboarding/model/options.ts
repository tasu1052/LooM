import type { AgeGroup, Fit, Gender, Situation, Style } from './onboardingDraft'

export const GENDERS: { label: string; value: Gender }[] = [
  { label: '남성', value: 'MALE' },
  { label: '여성', value: 'FEMALE' },
]

export const AGE_GROUPS: { label: string; value: AgeGroup }[] = [
  { label: '10대', value: 'UNDER_20' },
  { label: '20대 초반', value: 'EARLY_TWENTIES' },
  { label: '20대 후반', value: 'LATE_TWENTIES' },
  { label: '30대 이상', value: 'THIRTIES_PLUS' },
]

export const FIT_OPTIONS: {
  value: Fit
  label: string
  description: string
  silhouette: string
}[] = [
  {
    value: 'SLIM',
    label: '슬림핏',
    description: '몸에 맞게 떨어지는',
    silhouette: 'w-18',
  },
  {
    value: 'STANDARD',
    label: '정핏',
    description: '적당히 여유 있는',
    silhouette: 'w-24',
  },
  {
    value: 'OVER',
    label: '오버핏',
    description: '실루엣이 넉넉한',
    silhouette: 'w-36',
  },
]

export const STYLE_OPTIONS: { label: string; value: Style }[] = [
  { label: '포멀 클래식', value: 'FORMAL_CLASSIC' },
  { label: '캐주얼 데일리', value: 'CASUAL_DAILY' },
  { label: '스트릿 힙합', value: 'STREET_HIPHOP' },
  { label: '아메카지 / 고프코어', value: 'AMEKAJI_GORPCORE' },
]

export const SITUATION_OPTIONS: { label: string; value: Situation }[] = [
  { label: '일상', value: 'DAILY' },
  { label: '출근', value: 'WORK' },
  { label: '격식 있는 자리', value: 'FORMAL' },
  { label: '데이트', value: 'DATE' },
  { label: '운동', value: 'EXERCISE' },
  { label: '여행', value: 'TRAVEL' },
]

export function optionLabel<T extends string>(
  options: { label: string; value: T }[],
  value: T | null,
) {
  return options.find((option) => option.value === value)?.label ?? '미선택'
}
