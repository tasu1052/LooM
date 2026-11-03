import { PERSONAL_COLOR_OPTIONS, type PersonalColor } from '../../../shared/types/personalColor'

export type PersonalColorTone = {
  value: PersonalColor
  label: string
  description: string
  palette: string[]
}

// 팔레트 정본은 DB 시드(personal_color_palette, DECISIONS #58) — 설명·hex·순서를 V6 시드와 동일하게 유지한다.
// 시드 API 연동 전까지 결과 화면 표시는 이 FE 정적 상수를 쓴다 (#42, S15P31A104-51).
const TONE_DETAILS: Record<PersonalColor, { description: string; palette: string[] }> = {
  SPRING_LIGHT: {
    description: '맑고 연한 웜톤. 밝은 파스텔 계열의 가벼운 색이 잘 어울립니다.',
    palette: [
      '#C9551A',
      '#B61314',
      '#CC6B41',
      '#CB5D5C',
      '#CFA289',
      '#A1B486',
      '#E8E1D8',
      '#A9815C',
    ],
  },
  SPRING_WARM: {
    description: '노란 기가 도는 따뜻한 톤. 생기 있는 웜 컬러가 잘 어울립니다.',
    palette: [
      '#603725',
      '#D2BE7F',
      '#166C5C',
      '#1E2451',
      '#BD140F',
      '#677A9A',
      '#458E5D',
      '#66ABAE',
    ],
  },
  SPRING_BRIGHT: {
    description: '선명하고 화사한 웜톤. 채도 높은 비비드 컬러가 잘 어울립니다.',
    palette: [
      '#083A5D',
      '#830D12',
      '#C09E3D',
      '#0B432D',
      '#17797E',
      '#40150D',
      '#758F30',
      '#B11D23',
    ],
  },
  SUMMER_LIGHT: {
    description: '맑고 부드러운 쿨톤. 연한 파스텔 쿨 컬러가 잘 어울립니다.',
    palette: [
      '#AC5B6F',
      '#95CCB9',
      '#DAD27F',
      '#CFAE86',
      '#4C95B8',
      '#9694AC',
      '#BA9E93',
      '#E29896',
    ],
  },
  SUMMER_COOL: {
    description: '푸른 기가 도는 시원한 톤. 차분한 쿨 컬러가 잘 어울립니다.',
    palette: [
      '#8D0C08',
      '#781B33',
      '#1B1C23',
      '#A64335',
      '#974A52',
      '#720818',
      '#476897',
      '#3E4967',
    ],
  },
  SUMMER_SOFT: {
    description: '뿌옇고 은은한 쿨톤. 채도를 낮춘 뮤트 컬러가 잘 어울립니다.',
    palette: [
      '#242B37',
      '#7C848B',
      '#293D4F',
      '#48322A',
      '#40150D',
      '#0F534C',
      '#17797E',
      '#404D78',
    ],
  },
  AUTUMN_SOFT: {
    description: '부드럽고 차분한 웜톤. 흐린 듯 은은한 컬러가 잘 어울립니다.',
    palette: [
      '#928162',
      '#90653A',
      '#452A1D',
      '#637112',
      '#0F534C',
      '#716E60',
      '#598B8B',
      '#267468',
    ],
  },
  AUTUMN_WARM: {
    description: '깊고 따뜻한 톤. 머스타드·테라코타 같은 가을 컬러가 잘 어울립니다.',
    palette: [
      '#BE1007',
      '#830D12',
      '#9D5731',
      '#E44446',
      '#FA4F17',
      '#E29747',
      '#8A4F18',
      '#E5C654',
    ],
  },
  AUTUMN_DEEP: {
    description: '진하고 농후한 웜톤. 어둡고 깊이 있는 컬러가 잘 어울립니다.',
    palette: [
      '#414D78',
      '#0B1D17',
      '#372451',
      '#555438',
      '#8D0C08',
      '#2A1D19',
      '#59190C',
      '#286C37',
    ],
  },
  WINTER_DEEP: {
    description: '어둡고 강한 쿨톤. 블랙·버건디 등 깊은 컬러가 잘 어울립니다.',
    palette: [
      '#B11D23',
      '#353940',
      '#8D0C08',
      '#131330',
      '#310F08',
      '#1B1C23',
      '#0B432D',
      '#781B33',
    ],
  },
  WINTER_COOL: {
    description: '선명한 푸른 기의 쿨톤. 또렷한 원색 계열이 잘 어울립니다.',
    palette: [
      '#859D99',
      '#97849C',
      '#A1A48C',
      '#817D78',
      '#BC9F83',
      '#BE2946',
      '#858886',
      '#785A4B',
    ],
  },
  WINTER_BRIGHT: {
    description: '맑고 강렬한 쿨톤. 채도 높은 비비드 쿨 컬러가 잘 어울립니다.',
    palette: [
      '#DFDDD7',
      '#4A96BA',
      '#1F4574',
      '#131330',
      '#0F534C',
      '#E3BE25',
      '#8D0C08',
      '#1E2451',
    ],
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
