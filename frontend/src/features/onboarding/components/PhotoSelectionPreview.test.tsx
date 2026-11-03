import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PhotoSelectionPreview } from './PhotoSelectionPreview'

describe('온보딩 옷 선택 미리보기', () => {
  it('각 화면의 선택을 유지하며 5개 화면을 완료한다', () => {
    render(<PhotoSelectionPreview />)
    const next = screen.getByRole('button', { name: '다음' })
    expect((next as HTMLButtonElement).disabled).toBe(true)
    expect(
      within(screen.getByRole('group', { name: '1번째 옷 선택' })).getAllByRole('button'),
    ).toHaveLength(9)
    fireEvent.click(screen.getByRole('button', { name: '옷 01' }))
    fireEvent.click(next)
    fireEvent.click(screen.getByRole('button', { name: '옷 10' }))
    fireEvent.click(screen.getByRole('button', { name: '이전' }))
    expect(screen.getByRole('button', { name: '옷 01' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '다음' }))
    for (const id of ['19', '28', '37']) {
      fireEvent.click(screen.getByRole('button', { name: '다음' }))
      fireEvent.click(screen.getByRole('button', { name: `옷 ${id}` }))
    }
    fireEvent.click(screen.getByRole('button', { name: '선택 완료' }))
    expect(screen.getByText('5개 화면 선택 완료')).toBeTruthy()
  })
})
