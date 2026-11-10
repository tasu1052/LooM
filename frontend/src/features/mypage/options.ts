import type { Fit } from './types'

export { PERSONAL_COLOR_OPTIONS as PERSONAL_COLORS } from '../../shared/types/personalColor'

export const FIT_OPTIONS: { value: Fit; label: string }[] = [
  { value: 'SLIM', label: '슬림핏' },
  { value: 'STANDARD', label: '정핏' },
  { value: 'OVER', label: '오버핏' },
]
