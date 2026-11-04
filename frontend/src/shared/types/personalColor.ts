export type PersonalColor =
  | 'SPRING_LIGHT'
  | 'SPRING_WARM'
  | 'SPRING_BRIGHT'
  | 'SUMMER_LIGHT'
  | 'SUMMER_COOL'
  | 'SUMMER_SOFT'
  | 'AUTUMN_SOFT'
  | 'AUTUMN_WARM'
  | 'AUTUMN_DEEP'
  | 'WINTER_DEEP'
  | 'WINTER_COOL'
  | 'WINTER_BRIGHT'

// 한글명 정본은 DB 시드(personal_color, DECISIONS #58)와 동일하게 유지한다. 시드 API 연동 전까지 FE 표기는 이 상수를 쓴다.
export const PERSONAL_COLOR_OPTIONS: { label: string; value: PersonalColor }[] = [
  { label: '봄 라이트', value: 'SPRING_LIGHT' },
  { label: '봄 웜', value: 'SPRING_WARM' },
  { label: '봄 브라이트', value: 'SPRING_BRIGHT' },
  { label: '여름 라이트', value: 'SUMMER_LIGHT' },
  { label: '여름 쿨', value: 'SUMMER_COOL' },
  { label: '여름 소프트', value: 'SUMMER_SOFT' },
  { label: '가을 소프트', value: 'AUTUMN_SOFT' },
  { label: '가을 웜', value: 'AUTUMN_WARM' },
  { label: '가을 딥', value: 'AUTUMN_DEEP' },
  { label: '겨울 딥', value: 'WINTER_DEEP' },
  { label: '겨울 쿨', value: 'WINTER_COOL' },
  { label: '겨울 브라이트', value: 'WINTER_BRIGHT' },
]

export function isPersonalColor(value: unknown): value is PersonalColor {
  return PERSONAL_COLOR_OPTIONS.some((option) => option.value === value)
}
