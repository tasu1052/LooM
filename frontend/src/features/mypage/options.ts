import type { PersonalColor } from './types'

const PERSONAL_COLOR_VALUES: PersonalColor[] = [
  'SPRING_LIGHT',
  'SPRING_WARM',
  'SPRING_BRIGHT',
  'SUMMER_LIGHT',
  'SUMMER_COOL',
  'SUMMER_SOFT',
  'AUTUMN_SOFT',
  'AUTUMN_WARM',
  'AUTUMN_DEEP',
  'WINTER_DEEP',
  'WINTER_COOL',
  'WINTER_BRIGHT',
]

export const PERSONAL_COLORS = PERSONAL_COLOR_VALUES.map((value) => ({
  value,
  label: value.replace('_', ' '),
}))
