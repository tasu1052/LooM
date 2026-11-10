import { describe, expect, it } from 'vitest'
import { SLOT_ORDER, slotOfCategory } from '../closet/types'
import { SLOTS } from './types'

describe('슬롯', () => {
  it('상의 · 하의 · 아우터만 있다 (신발 · 모자 없음, #103)', () => {
    expect(SLOTS.map(({ slot }) => slot)).toEqual(['top', 'bottom', 'outer'])
    expect(SLOT_ORDER).toEqual(['top', 'bottom', 'outer'])
  })

  it('신발 · 모자 카테고리는 슬롯이 아니다', () => {
    expect(slotOfCategory('SHOES')).toBeNull()
    expect(slotOfCategory('HAT')).toBeNull()
    expect(slotOfCategory('OUTER')).toBe('outer')
  })
})
