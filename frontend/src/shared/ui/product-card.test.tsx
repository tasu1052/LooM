import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ProductCard } from './ProductCard'
import { FeedbackButton } from './FeedbackButton'

describe('상품 공통 컴포넌트', () => {
  it('상품 이미지와 배지 및 피드백 결과를 표시한다', () => {
    const { rerender } = render(
      <ProductCard
        src="/item.png"
        alt="셔츠 사진"
        name="셔츠"
        brand="브랜드"
        meta="30,000원"
        feedback="like"
        showBadge
      />,
    )
    expect(screen.getByRole('img', { name: '셔츠 사진' })).toBeDefined()
    expect(screen.getByText('IN OUTFIT')).toBeDefined()
    expect(screen.getByLabelText('좋아요')).toBeDefined()
    rerender(
      <ProductCard
        alt="셔츠 사진"
        name="셔츠"
        brand="브랜드"
        feedback="dislike"
        showBrand={false}
      />,
    )
    expect(screen.queryByText('브랜드')).toBeNull()
    expect(screen.getByText('별로예요 · 다음 추천에서 줄일게요')).toBeDefined()
    expect(screen.queryByRole('img', { name: '셔츠 사진' })).toBeNull()
  })
  it('피드백 버튼의 선택 상태와 비활성 동작을 제공한다', () => {
    const onClick = vi.fn()
    const { rerender } = render(<FeedbackButton feedback="like" selected onClick={onClick} />)
    expect(screen.getByRole('button', { name: '좋아요' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '좋아요' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<FeedbackButton feedback="like" disabled onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: '좋아요' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('이미지를 불러오지 못하면 깨진 아이콘 대신 빈 칸으로 둔다 (REC-TC-10)', () => {
    const { container } = render(
      <ProductCard src="https://example.invalid/broken.jpg" alt="깨진 사진" name="깨진 셔츠" />,
    )
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('깨진 셔츠')
  })
})
