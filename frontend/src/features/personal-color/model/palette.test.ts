import { describe, expect, it } from 'vitest'
import { PERSONAL_COLOR_TONES } from './palette'

describe('퍼스널 컬러 팔레트 상수 (#42)', () => {
  it('12톤 전부에 한글명 · 설명 · 팔레트가 있다', () => {
    expect(PERSONAL_COLOR_TONES).toHaveLength(12)
    expect(new Set(PERSONAL_COLOR_TONES.map((tone) => tone.value)).size).toBe(12)
    for (const tone of PERSONAL_COLOR_TONES) {
      expect(tone.label.length).toBeGreaterThan(0)
      expect(tone.description.length).toBeGreaterThan(0)
      expect(tone.palette.length).toBeGreaterThanOrEqual(1)
      expect(tone.palette.length).toBeLessThanOrEqual(8)
      for (const hex of tone.palette) {
        expect(hex).toMatch(/^#[0-9A-F]{6}$/)
      }
    }
  })
})
