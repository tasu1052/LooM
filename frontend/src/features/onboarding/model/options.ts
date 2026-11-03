import type { Fit } from './onboardingDraft'
export { STYLE_OPTIONS, SITUATION_OPTIONS } from '../../../shared/types/preferences'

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
