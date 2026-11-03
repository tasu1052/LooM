export type Style = 'FORMAL_CLASSIC' | 'CASUAL_DAILY' | 'STREET_HIPHOP' | 'AMEKAJI_GORPCORE'
export type Situation = 'DAILY' | 'WORK' | 'FORMAL' | 'DATE' | 'EXERCISE' | 'TRAVEL'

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
