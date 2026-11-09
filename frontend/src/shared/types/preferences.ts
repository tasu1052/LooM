export type Situation = 'DAILY' | 'WORK' | 'FORMAL' | 'DATE' | 'EXERCISE' | 'TRAVEL'

export const SITUATION_OPTIONS: { label: string; value: Situation }[] = [
  { label: '일상', value: 'DAILY' },
  { label: '출근', value: 'WORK' },
  { label: '격식 있는 자리', value: 'FORMAL' },
  { label: '데이트', value: 'DATE' },
  { label: '운동', value: 'EXERCISE' },
  { label: '여행', value: 'TRAVEL' },
]

// 취향 벡터 10키, 합 1 (#92). 온보딩 전에는 null.
export const STYLE_LABELS = {
  CASUAL_BASIC: '캐주얼 베이직',
  MINIMAL_MODERN: '미니멀 모던',
  CLASSIC_FORMAL: '클래식 포멀',
  STREET_HIPHOP: '스트릿 힙합',
  AMEKAJI_WORKWEAR: '아메카지 워크웨어',
  GORPCORE_OUTDOOR: '고프코어 아웃도어',
  SPORTY_ATHLEISURE: '스포티 애슬레저',
  PREPPY_COLLEGIATE: '프레피 칼리지',
  ROMANTIC_FEMININE: '로맨틱 페미닌',
  OTHER: '기타',
} as const

export type StyleKey = keyof typeof STYLE_LABELS
export type StyleVector = Partial<Record<StyleKey, number>>

// 비율이 큰 순서로 이름만 고른다. 기타는 취향으로 보여주지 않는다.
export function topStyleLabels(styles: StyleVector | null | undefined, count = 3) {
  return (Object.keys(STYLE_LABELS) as StyleKey[])
    .filter((key) => key !== 'OTHER' && (styles?.[key] ?? 0) > 0)
    .sort((left, right) => (styles?.[right] ?? 0) - (styles?.[left] ?? 0))
    .slice(0, count)
    .map((key) => STYLE_LABELS[key])
}
