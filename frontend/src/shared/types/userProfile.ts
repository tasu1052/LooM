export type Gender = 'MALE' | 'FEMALE'
export type AgeGroup = 'UNDER_20' | 'EARLY_TWENTIES' | 'LATE_TWENTIES' | 'THIRTIES_PLUS'

export const GENDER_OPTIONS: { label: string; value: Gender }[] = [
  { label: '남성', value: 'MALE' },
  { label: '여성', value: 'FEMALE' },
]

export const AGE_GROUP_OPTIONS: { label: string; value: AgeGroup }[] = [
  { label: '10대', value: 'UNDER_20' },
  { label: '20대 초반', value: 'EARLY_TWENTIES' },
  { label: '20대 후반', value: 'LATE_TWENTIES' },
  { label: '30대 이상', value: 'THIRTIES_PLUS' },
]
