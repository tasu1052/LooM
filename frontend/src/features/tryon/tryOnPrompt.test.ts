import { describe, expect, it } from 'vitest'
import type { ClothesSummary } from '../outfit/types'
import { tryOnItems } from './garmentImage'
import { HARD_PROMPT_LIMIT, MAX_PROMPT_CHARS, buildOutfitPrompt, colorName } from './tryOnPrompt'

let nextId = 1
function item(over: Partial<ClothesSummary> = {}): ClothesSummary {
  return {
    clothesId: nextId++,
    name: '',
    price: '10000.00',
    imageUrl: 'https://img/x.jpg',
    purchaseUrl: 'https://buy/x',
    category: 'TOP',
    available: true,
    ...over,
  }
}

const top = item({
  name: '오버핏 크루넥 니트 스웨터',
  signatureColor: '#1A2B3C',
  fit: 'OVER',
  visualAttrs: { type: 'top', length: 'regular', sleeve: 'long', logo: 'small', neck: 'crew' },
})
const bottom = item({
  name: '와이드 데님 팬츠',
  category: 'BOTTOM',
  signatureColor: '#4F6E96',
  silhouette: 'WIDE',
  visualAttrs: { type: 'bottom', length: 'full', sleeve: null, logo: 'none', neck: null },
})
const outer = item({
  name: '트러커 데님 자켓',
  category: 'OUTER',
  signatureColor: '#F5F5F5',
  visualAttrs: { type: 'outerwear', length: 'crop', sleeve: 'long', logo: 'none', neck: 'collar' },
})

describe('buildOutfitPrompt', () => {
  it('상의 + 하의: 한 문장, 아우터 문구 없음', () => {
    const prompt = buildOutfitPrompt({ top, bottom })
    expect(prompt).toBe(
      'Substitute the outfit with navy long-sleeve crew-neck oversized knit sweater with a small logo and denim blue wide-leg jeans.',
    )
    expect(prompt).not.toContain('outer layer')
  })

  it('상의 + 하의 + 아우터: 아우터는 항상 열고 입는다', () => {
    const prompt = buildOutfitPrompt({ top, bottom, outer })
    expect(prompt).toMatch(
      /^Substitute the outfit with .+, .+, and .+, with the outer layer worn open over the top\.$/,
    )
    expect(prompt).toContain('denim jacket')
    expect(prompt).not.toContain('closed')
  })

  it('값이 없는 항목은 지어내지 않고 건너뛴다', () => {
    const bare = item({ name: '무지 티셔츠', visualAttrs: null })
    expect(buildOutfitPrompt({ top: bare, bottom: item({ category: 'BOTTOM', name: '' }) })).toBe(
      'Substitute the outfit with t-shirt and trousers.',
    )
  })

  it('쓸 단품이 없으면 빈 문자열', () => {
    expect(buildOutfitPrompt({})).toBe('')
    expect(buildOutfitPrompt({ top: item({ imageUrl: null }) })).toBe('')
  })

  it('한 벌만 있어도 문장이 성립한다', () => {
    expect(buildOutfitPrompt({ outer })).toMatch(/worn open\.$/)
    expect(buildOutfitPrompt({ outer })).not.toContain('over the top')
    expect(buildOutfitPrompt({ top })).toMatch(/^Substitute the outfit with .+ knit sweater.+\.$/)
  })

  it('원피스 · 액세서리 · 판매 종료 · 이미지 없음은 이미지와 프롬프트 모두에서 뺀다', () => {
    const dress = item({ name: '원피스', visualAttrs: { type: 'dress' } })
    const accessory = item({ category: 'BOTTOM', visualAttrs: { type: 'accessory' } })
    const sold = item({ category: 'OUTER', available: false })
    const list = { top: dress, bottom: accessory, outer: sold }
    expect(tryOnItems(list)).toEqual([])
    expect(buildOutfitPrompt(list)).toBe('')
    expect(tryOnItems({ top, bottom, outer: sold }).map(({ slot }) => slot)).toEqual([
      'top',
      'bottom',
    ])
  })

  it('이름 키워드가 없으면 슬롯 기본 이름으로 떨어진다 (OUTER 슬롯의 사진상 상의)', () => {
    // 아우터 카테고리인데 사진상 top 인 니트: 이름에 키워드가 없으면 jacket 이라고 말하게 된다 (-163 완료 조건 기록용)
    const knitInOuter = item({
      name: '라운드 가디',
      category: 'OUTER',
      visualAttrs: { type: 'top', length: 'regular', sleeve: 'long', logo: 'none', neck: 'crew' },
    })
    expect(buildOutfitPrompt({ top, bottom, outer: knitInOuter })).toContain('crew-neck jacket')
    // 이름에 키워드가 있으면 맞게 나온다
    const named = { ...knitInOuter, name: '라운드 니트 가디건' }
    expect(buildOutfitPrompt({ top, bottom, outer: named })).toContain('cardigan')
  })

  it('길면 상세를 뒤에서부터 줄여 목표 길이 이하로 만든다', () => {
    const full = buildOutfitPrompt({ top, bottom, outer }, 10_000)
    const short = buildOutfitPrompt({ top, bottom, outer }, full.length - 5)
    expect(short.length).toBeLessThanOrEqual(full.length - 5)
    expect(short).toContain('Substitute the outfit with')
    expect(short.length).toBeGreaterThan(0)
  })

  it('세 벌이 모두 상세가 많아도 700자 이하, 절대 한도 949자는 넘지 않는다', () => {
    const rich = (over: Partial<ClothesSummary>) =>
      item({
        signatureColor: '#7E2A3B',
        fit: 'OVER',
        pattern: 'STRIPE',
        materialTexture: 'LEATHER',
        visualAttrs: { type: 'top', length: 'crop', sleeve: 'long', logo: 'large', neck: 'collar' },
        ...over,
      })
    const prompt = buildOutfitPrompt({
      top: rich({ name: '스트라이프 오버핏 셔츠' }),
      bottom: rich({ name: '와이드 레더 팬츠', category: 'BOTTOM', silhouette: 'WIDE' }),
      outer: rich({ name: '레더 라이더 자켓', category: 'OUTER' }),
    })
    expect(prompt.length).toBeLessThanOrEqual(MAX_PROMPT_CHARS)
    expect(prompt.length).toBeLessThanOrEqual(HARD_PROMPT_LIMIT)
    // 아주 작은 한도를 줘도 절대 한도는 넘지 않는다
    expect(buildOutfitPrompt({ top, bottom, outer }, 5_000).length).toBeLessThanOrEqual(
      HARD_PROMPT_LIMIT,
    )
  })

  it('값에 constructor 같은 상속 키가 들어와도 깨지지 않는다', () => {
    const odd = item({
      name: '티셔츠',
      fit: 'constructor',
      visualAttrs: { sleeve: 'toString', neck: '__proto__' },
    })
    expect(buildOutfitPrompt({ top: odd })).toBe('Substitute the outfit with t-shirt.')
  })
})

describe('colorName', () => {
  it('가장 가까운 색 이름을 고른다', () => {
    expect(colorName('#000000')).toBe('black')
    expect(colorName('#FFFFFF')).toBe('white')
    expect(colorName('#1A2B3C')).toBe('navy')
  })

  it('형식이 틀리면 null', () => {
    expect(colorName(null)).toBeNull()
    expect(colorName('bogus')).toBeNull()
    expect(colorName('#12345')).toBeNull()
  })
})
