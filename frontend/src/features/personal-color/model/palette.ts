import { PERSONAL_COLOR_OPTIONS, type PersonalColor } from '../../../shared/types/personalColor'

export type PersonalColorTone = {
  value: PersonalColor
  label: string
  description: string
  palette: string[]
}

// 팔레트 정본은 DB 시드(personal_color_palette, DECISIONS #58).
// 시드 API 연동 전까지 결과 화면 표시는 이 FE 정적 상수를 쓴다 (#42, S15P31A104-51).
const TONE_DETAILS: Record<PersonalColor, { description: string; palette: string[] }> = {
  SPRING_LIGHT: {
    description: '맑고 연한 웜톤. 밝은 파스텔과 크림 컬러가 얼굴을 환하게 밝혀요.',
    palette: ['#FFE3B3', '#FFD1B8', '#FFF0C9', '#CBE8C5', '#FFDDE0', '#F6E7D8'],
  },
  SPRING_WARM: {
    description: '노란 기가 도는 선명한 웜톤. 따뜻하고 생기 있는 컬러가 잘 어울려요.',
    palette: ['#FFB85C', '#FF8A5B', '#FFD166', '#A4C96E', '#FF9E7D', '#F2C14E'],
  },
  SPRING_BRIGHT: {
    description: '채도가 높고 쨍한 웜톤. 비비드한 컬러가 또렷한 인상을 살려줘요.',
    palette: ['#FF7A3C', '#FFC400', '#FF4F6E', '#2EC06E', '#1FB6CE', '#FF9E2C'],
  },
  SUMMER_LIGHT: {
    description: '푸른 기가 도는 연한 쿨톤. 안개 낀 듯 부드러운 파스텔이 어울려요.',
    palette: ['#CFE4F2', '#F2D4E2', '#DBD5EE', '#C5E5DA', '#F4E4EE', '#CCD9F0'],
  },
  SUMMER_COOL: {
    description: '차분한 중채도 쿨톤. 로즈·라벤더 계열이 피부를 맑아 보이게 해요.',
    palette: ['#84B4DA', '#C890BE', '#9492C6', '#6CB8AE', '#DE8FA9', '#7390BC'],
  },
  SUMMER_SOFT: {
    description: '회색빛이 섞인 뮤트한 쿨톤. 톤 다운된 스모키 컬러가 어울려요.',
    palette: ['#A7BAC9', '#C3AABD', '#8FA0B5', '#9FB8AC', '#C9B6C6', '#7F93A8'],
  },
  AUTUMN_SOFT: {
    description: '부드럽게 가라앉은 웜톤. 베이지·카키 같은 흙빛 컬러가 어울려요.',
    palette: ['#C9B08A', '#AB9070', '#B3A356', '#8B9A5E', '#BE8A69', '#9C7D5C'],
  },
  AUTUMN_WARM: {
    description: '깊고 따뜻한 웜톤. 캐러멜·머스터드처럼 농익은 컬러가 어울려요.',
    palette: ['#B5651D', '#C68E3F', '#8C5A2B', '#6E8B23', '#A0522D', '#D2A054'],
  },
  AUTUMN_DEEP: {
    description: '진하고 묵직한 웜톤. 다크 브라운·올리브가 분위기를 살려줘요.',
    palette: ['#7C4A12', '#4E3B31', '#5A6B2F', '#733E2E', '#8A6D3B', '#3F2E24'],
  },
  WINTER_DEEP: {
    description: '어둡고 선명한 쿨톤. 딥 네이비·버건디 같은 진한 컬러가 어울려요.',
    palette: ['#1F2A44', '#4A0E2E', '#0B4D32', '#2C1A47', '#5A0A1F', '#0B3C5D'],
  },
  WINTER_COOL: {
    description: '푸른 기가 또렷한 쿨톤. 화이트·블랙과 선명한 원색 대비가 어울려요.',
    palette: ['#2456C4', '#B01E68', '#0F8A8A', '#5B2E9E', '#D61F4C', '#1B1F3B'],
  },
  WINTER_BRIGHT: {
    description: '채도와 대비가 강한 쿨톤. 형광에 가까운 쨍한 컬러도 소화해요.',
    palette: ['#1F51FF', '#FF1E6B', '#00C2D1', '#7A1FFF', '#00B25D', '#FF2E96'],
  },
}

export const PERSONAL_COLOR_TONES: PersonalColorTone[] = PERSONAL_COLOR_OPTIONS.map(
  ({ value, label }) => ({ value, label, ...TONE_DETAILS[value] }),
)

export function getPersonalColorTone(value: PersonalColor): PersonalColorTone {
  const tone = PERSONAL_COLOR_TONES.find((candidate) => candidate.value === value)
  if (!tone) throw new Error(`알 수 없는 퍼스널 컬러예요: ${value}`)
  return tone
}
