import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FitCard } from './FitCard'
import { LookCard } from './LookCard'
import { StyleCard } from './StyleCard'

afterEach(cleanup)

describe('선택 카드', () => {
  it('옷 카드 선택과 비활성 상태를 전달한다', () => {
    const onClick = vi.fn()
    const { rerender } = render(<LookCard alt="재킷" number="01" selected onClick={onClick} />)
    expect(screen.getByRole('button', { name: '재킷' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '재킷' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<LookCard alt="재킷" number="01" disabled onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: '재킷' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
  it('핏 라디오 선택을 부모에 전달한다', () => {
    const onChange = vi.fn()
    render(<FitCard name="fit" value="OVER" selected={false} onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: /오버핏/ }))
    expect(onChange).toHaveBeenCalledWith('OVER')
  })
  it('스타일 이미지와 선택 순서를 표시한다', () => {
    render(<StyleCard src="/style.png" alt="스타일 사진" label="미니멀" selected order="01" />)
    expect(screen.getByRole('img', { name: '스타일 사진' })).toBeDefined()
    expect(screen.getByText('01')).toBeDefined()
  })
})
