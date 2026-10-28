import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('텍스트 스타일과 글자색은 서로 다른 속성이라 둘 다 남긴다', () => {
    expect(cn('text-heading-page', 'text-fg-muted')).toBe('text-heading-page text-fg-muted')
  })

  it('같은 속성이 겹치면 뒤의 클래스를 남긴다', () => {
    expect(cn('text-fg', 'text-fg-muted')).toBe('text-fg-muted')
    expect(cn('text-body-small', 'text-body-large')).toBe('text-body-large')
    expect(cn('shadow-pop', 'shadow-overlay')).toBe('shadow-overlay')
    expect(cn('bg-page', 'bg-sunken')).toBe('bg-sunken')
  })

  it('조건부 클래스를 받는다', () => {
    const isSelected = false
    expect(cn('border-line', isSelected && 'border-accent', undefined)).toBe('border-line')
  })
})
