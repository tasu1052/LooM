import type { Fit } from './onboardingDraft'

export const FIT_OPTIONS: {
  value: Fit
  label: string
  description: string
}[] = [
  {
    value: 'SLIM',
    label: '슬림핏',
    description: '몸선에 붙는 · 여유 거의 없음',
  },
  {
    value: 'STANDARD',
    label: '정핏',
    description: '주먹 하나 정도 여유',
  },
  {
    value: 'OVER',
    label: '오버핏',
    description: '품이 넓고 어깨선이 내려옴',
  },
]
