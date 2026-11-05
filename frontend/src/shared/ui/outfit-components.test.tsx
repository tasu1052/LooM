import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OutfitSlot } from './OutfitSlot'
import { OutfitCard } from './OutfitCard'
import { OrderSlot, type OrderSlotItem } from './OrderSlot'

afterEach(cleanup)
describe('코디 공통 컴포넌트', () => {
  it('슬롯 상태와 제거 동작을 표시한다', () => {
    const onClear = vi.fn()
    render(
      <OutfitSlot state="filled" category="상의" item="셔츠" alt="셔츠 사진" onClear={onClear} />,
    )
    fireEvent.click(screen.getByRole('button', { name: '상의 제거' }))
    expect(onClear).toHaveBeenCalledOnce()
  })
  it('없는 부위와 이미지의 대체 텍스트를 표시한다', () => {
    render(
      <OutfitCard
        name="코디"
        outer={null}
        top={{ src: '/shirt.png', alt: '상의 사진' }}
        bottom={{ alt: '하의' }}
      />,
    )
    expect(screen.getByLabelText('아우터 없음')).toBeDefined()
    expect(screen.getByRole('img', { name: '상의 사진' })).toBeDefined()
  })
  it('키보드 순서 변경 및 선택 항목 제외를 전달한다', () => {
    const items: OrderSlotItem[] = [
      { id: 'top', category: 'TOP', label: '상의', required: true },
      { id: 'outer', category: 'OUTER', label: '아우터', required: false },
    ]
    const reorder = vi.fn()
    const toggle = vi.fn()
    render(<OrderSlot items={items} onReorder={reorder} onToggle={toggle} />)
    fireEvent.keyDown(screen.getByRole('button', { name: '상의 순서 이동' }), { key: 'ArrowUp' })
    expect(reorder).not.toHaveBeenCalled()
    fireEvent.keyDown(screen.getByRole('button', { name: '상의 순서 이동' }), { key: 'ArrowDown' })
    expect(reorder).toHaveBeenCalledWith([items[1], items[0]])
    fireEvent.click(screen.getByRole('button', { name: '아우터 제외' }))
    expect(toggle).toHaveBeenCalledWith('outer')
  })
})
