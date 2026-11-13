import type { ClothesSummary, Slot } from '../outfit/types'
import { tryOnItems } from './garmentImage'

/**
 * Decart Lucy VTON 착장 프롬프트 (S15P31A104-163). 프로토타입 pipeline/tryon_prompt.py 를 옮겼다.
 * 합성 이미지(상의 → 하의 → 아우터 세로 한 장)와 함께 set_image 의 prompt 로 보낸다.
 *
 * 공식 가이드: "Substitute the outfit with ..." 한 문장, 보이는 것만 묘사, 아우터는 열림/닫힘 명시.
 * 없는 값은 건너뛰고 지어내지 않는다. 길이 한도를 넘으면 Decart 가 연결을 끊는다 ('Prompt is too long').
 */

/** 목표 길이. 문서의 약 750자 한도보다 여유를 둔다 */
export const MAX_PROMPT_CHARS = 700
/** 이 모델이 실제로 끊는 길이 (프로토타입 실측). 어떤 경우에도 넘기지 않는다 */
export const HARD_PROMPT_LIMIT = 949

type Category = 'TOP' | 'BOTTOM' | 'OUTER'

const CATEGORY_OF_SLOT: Record<Slot, Category> = { top: 'TOP', bottom: 'BOTTOM', outer: 'OUTER' }

// 색 이름은 대표색 hex 에서 RGB 거리가 가장 가까운 이름으로 정한다
const PALETTE: Record<string, [number, number, number]> = {
  black: [20, 20, 20],
  charcoal: [60, 60, 65],
  grey: [128, 128, 128],
  'light grey': [200, 200, 200],
  white: [245, 245, 245],
  ivory: [240, 232, 215],
  beige: [215, 195, 160],
  cream: [245, 238, 215],
  tan: [190, 150, 105],
  camel: [190, 140, 80],
  brown: [110, 70, 45],
  'dark brown': [65, 40, 30],
  burgundy: [110, 25, 40],
  red: [200, 30, 40],
  orange: [230, 120, 40],
  mustard: [210, 165, 40],
  yellow: [240, 210, 70],
  olive: [100, 105, 50],
  khaki: [150, 140, 90],
  green: [50, 140, 70],
  'dark green': [30, 70, 45],
  mint: [160, 215, 190],
  teal: [30, 120, 125],
  'sky blue': [140, 190, 230],
  'light blue': [170, 200, 225],
  blue: [50, 100, 190],
  'denim blue': [80, 110, 150],
  navy: [25, 35, 80],
  purple: [110, 60, 150],
  lavender: [190, 170, 220],
  pink: [235, 150, 175],
  'light pink': [245, 205, 215],
}

// 상품명 키워드 → 영어 옷 이름. 슬롯별로 따로 두고, 위에 있을수록 먼저 적용된다 (한글 + 영문)
const NOUNS: Record<Category, [RegExp, string][]> = {
  OUTER: [
    [/후드\s?집업|후디\s?집업|집업\s?(후드|후디)|zip[- ]?up\s?hood/i, 'zip-up hoodie'],
    [/가디건|카디건|cardigan/i, 'cardigan'],
    [/패딩|다운|푸퍼|puffer|down/i, 'puffer jacket'],
    [/블레이저|blazer/i, 'blazer'],
    [/트렌치|trench/i, 'trench coat'],
    [/코트|coat/i, 'coat'],
    [/무스탕|shearling|퍼\s?(재킷|자켓|코트)|테디|boa/i, 'shearling jacket'],
    [/플리스|후리스|뽀글이|fleece/i, 'fleece jacket'],
    [/레더|가죽|라이더|leather|rider/i, 'leather jacket'],
    [/블루종|MA-?1|봄버|bomber|varsity|바시티|스타디움/i, 'bomber jacket'],
    [/트러커|데님\s?(재킷|자켓)|trucker|denim jacket/i, 'denim jacket'],
    [/바람막이|윈드|아노락|나일론|코치|windbreaker|anorak/i, 'nylon windbreaker'],
    [/트레이닝|져지|track/i, 'track jacket'],
    [/베스트|조끼|vest/i, 'vest'],
    [/후드|후디|hood/i, 'hoodie'],
    [/점퍼|자켓|재킷|쟈켓|jacket|jumper/i, 'jacket'],
    [/셔츠|shirt/i, 'shirt jacket'],
  ],
  TOP: [
    [/후드|후디|hood/i, 'hoodie'],
    [/맨투맨|스웨트|sweatshirt|crewneck sweat/i, 'sweatshirt'],
    [/니트|스웨터|풀오버|knit|sweater|pullover/i, 'knit sweater'],
    [/폴로|polo/i, 'polo shirt'],
    [/블라우스|blouse/i, 'blouse'],
    // 원본(tryon_prompt.py)은 '셔츠' 행이 먼저라 티셔츠가 전부 shirt 로 떨어진다. 티셔츠만 앞으로 뺐다
    [/티셔츠|t-?shirt/i, 't-shirt'],
    [/셔츠|남방|shirt/i, 'shirt'],
    [/나시|슬리브리스|민소매|sleeveless|tank/i, 'sleeveless top'],
    [/티셔츠|티$|반팔|반소매|롱슬리브|긴팔|tee|t-shirt|long sleeve/i, 't-shirt'],
    [/탑|top/i, 'top'],
  ],
  BOTTOM: [
    [/반바지|쇼츠|숏츠|버뮤다|shorts?/i, 'shorts'],
    [/스커트|치마|skirt/i, 'skirt'],
    [/레깅스|leggings/i, 'leggings'],
    [/청바지|데님|jeans?|denim/i, 'jeans'],
    [/슬랙스|slacks/i, 'slacks'],
    [/조거|jogger/i, 'jogger pants'],
    [/카고|cargo/i, 'cargo pants'],
    [/스웨트\s?팬츠|트레이닝|sweat\s?pants?/i, 'sweatpants'],
    [/팬츠|바지|트라우저|pants?|trousers?/i, 'trousers'],
  ],
}
const FALLBACK_NOUN: Record<Category, string> = { TOP: 'top', BOTTOM: 'trousers', OUTER: 'jacket' }

const NECK: Record<string, string> = {
  crew: 'crew-neck',
  collar: 'collared',
  turtle: 'turtleneck',
  hood: 'hooded',
  v_neck: 'V-neck',
  wide: 'wide-neck',
}
const SLEEVE: Record<string, string> = {
  long: 'long-sleeve',
  short: 'short-sleeve',
  sleeveless: 'sleeveless',
}
const LENGTH: Record<string, string> = {
  crop: 'cropped',
  mid: 'mid-length',
  long: 'long',
  full: 'full-length',
}
const FIT: Record<string, string> = { OVER: 'oversized', SLIM: 'slim-fit' } // STANDARD 는 말하지 않는다
const PATTERN: Record<string, string> = { STRIPE: 'striped', CHECK: 'checked', PRINT: 'printed' }
const TEXTURE: Record<string, string> = { KNIT: 'knit', DENIM: 'denim', LEATHER: 'leather' }
const SILHOUETTE: Record<string, string> = {
  WIDE: 'wide-leg',
  TAPERED: 'tapered',
  STRAIGHT: 'straight-leg',
  BOXY: 'boxy',
  LOOSE: 'loose',
}

const LOGO: Record<string, string> = { small: ' with a small logo', large: ' with a large logo' }

/** 상속된 속성(constructor 등)이 걸리지 않게 소유 키만 찾는다 */
function pick(map: Record<string, string>, key: string | null | undefined) {
  return key && Object.hasOwn(map, key) ? map[key] : undefined
}

/** 대표색 hex(#RRGGBB) → 가장 가까운 색 이름. 형식이 틀리면 null */
export function colorName(hex: string | null | undefined): string | null {
  const h = (hex ?? '').replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null
  const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  let best: string | null = null
  let bestDistance = Infinity
  for (const [name, color] of Object.entries(PALETTE)) {
    const distance = color.reduce((sum, c, i) => sum + (c - rgb[i]) ** 2, 0)
    if (distance < bestDistance) {
      best = name
      bestDistance = distance
    }
  }
  return best
}

function nounOf(item: ClothesSummary, category: Category) {
  const name = item.name ?? ''
  for (const [pattern, noun] of NOUNS[category]) {
    if (pattern.test(name)) return noun
  }
  return FALLBACK_NOUN[category]
}

/** 상세 설명 조각, 우선순위 높은 순. 줄여야 할 때는 뒤에서부터 버린다 */
function details(item: ClothesSummary, category: Category, noun: string) {
  const va = item.visualAttrs ?? {}
  const out: string[] = []
  // 소매 · 목선: 이름에 이미 들어 있는 말(후드, 셔츠, 반팔 ...)과 겹치지 않게 한다
  if (category !== 'BOTTOM') {
    const sleeve = pick(SLEEVE, va.sleeve)
    if (sleeve && !['sleeveless top', 'vest', 't-shirt'].includes(noun)) {
      out.push(sleeve)
    } else if (va.sleeve === 'short' && noun === 't-shirt') {
      out.push('short-sleeve')
    }
    const neck = pick(NECK, va.neck)
    if (neck && !noun.includes('hood') && !['shirt', 'polo shirt', 'blouse'].includes(noun)) {
      out.push(neck)
    }
  }
  const length = pick(LENGTH, va.length)
  if (length && !(category === 'BOTTOM' && (va.length === 'full' || va.length === 'long'))) {
    out.push(length)
  }
  const fit = pick(FIT, item.fit)
  if (fit) out.push(fit)
  const silhouette = pick(SILHOUETTE, item.silhouette)
  if (silhouette && category === 'BOTTOM') out.push(silhouette)
  const pattern = pick(PATTERN, item.pattern)
  if (pattern) out.push(pattern)
  const texture = pick(TEXTURE, item.materialTexture)
  if (texture && !noun.includes(texture) && texture !== 'denim') out.push(texture)
  return out
}

/** 한 벌 설명. drop 만큼 우선순위 낮은 상세를 뺀다 */
function describe(item: ClothesSummary, category: Category, drop: number) {
  const noun = nounOf(item, category)
  let det = details(item, category, noun)
  if (drop) det = det.slice(0, Math.max(0, det.length - drop))
  const head = [colorName(item.signatureColor), ...det, noun].filter(Boolean).join(' ')
  const tail = drop < 3 ? (pick(LOGO, item.visualAttrs?.logo) ?? '') : ''
  return head + tail
}

function sentence(parts: string[], hasTop: boolean, hasOuter: boolean) {
  const joined =
    parts.length === 1
      ? parts[0]
      : parts.length === 2
        ? `${parts[0]} and ${parts[1]}`
        : `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`
  // 아우터는 항상 열고 입는다 (확정안 4)
  const outer = hasOuter ? `, with the outer layer worn open${hasTop ? ' over the top' : ''}` : ''
  return `Substitute the outfit with ${joined}${outer}.`
}

/**
 * 코디의 착장 프롬프트. 합성 이미지에 들어가는 단품(tryOnItems)만 설명한다.
 * 상의 → 하의 → 아우터 순서가 이미지의 위 → 아래 순서와 같다. 쓸 단품이 없으면 빈 문자열.
 * 길면 상세를 뒤에서부터 줄이고, 그래도 넘으면 maxChars 로 자른다 (hardLimit 은 넘기지 않는다).
 */
export function buildOutfitPrompt(
  clothesList: Partial<Record<Slot, ClothesSummary>>,
  maxChars = MAX_PROMPT_CHARS,
) {
  const items = tryOnItems(clothesList)
  if (items.length === 0) return ''
  const limit = Math.min(maxChars, HARD_PROMPT_LIMIT)
  const hasTop = items.some(({ slot }) => slot === 'top')
  const hasOuter = items.some(({ slot }) => slot === 'outer')
  let text = ''
  for (let drop = 0; drop < 6; drop++) {
    const parts = items.map(({ slot, item }) => describe(item, CATEGORY_OF_SLOT[slot], drop))
    text = sentence(parts, hasTop, hasOuter)
    if (text.length <= limit) return text
  }
  return text.slice(0, limit)
}
