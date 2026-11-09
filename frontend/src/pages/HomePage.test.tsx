import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecommendEntry } from '../features/recommend/components/RecommendEntry'
import { session } from '../shared/auth/session'
import { ToastProvider } from '../shared/ui/Toast'
import HomePage from './HomePage'

const fetchMock = vi.fn<typeof fetch>()

function openHome() {
  return render(
    <MemoryRouter initialEntries={['/home']}>
      <ToastProvider>
        <Routes>
          <Route path="/home" element={<HomePage preview />} />
          <Route path="/recommend" element={<RecommendEntry />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(
    Response.json({ data: { recommendationId: 1, items: [], createdAt: '2026-11-09T00:00:00Z' } }),
  )
  vi.stubGlobal('fetch', fetchMock)
  session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: true })
})

afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
})

describe('홈 추천 조건', () => {
  it('상황, 예산, 시즌을 각각 선택하고 변경하거나 해제할 수 있다', () => {
    openHome()
    const situation = within(screen.getByRole('group', { name: '상황' }))
    const budget = within(screen.getByRole('group', { name: '예산' }))
    const season = within(screen.getByRole('group', { name: '시즌' }))

    fireEvent.click(season.getByRole('button', { name: '여름' }))
    expect(screen.getByRole('heading', { name: /여름 룩을/ })).toBeTruthy()
    fireEvent.click(situation.getByRole('button', { name: '일상' }))
    fireEvent.click(budget.getByRole('button', { name: '5만 원 이하' }))
    expect(screen.getByRole('heading', { name: /여름 일상 룩을/ }).textContent).toContain(
      '5만 원 이하에서 엮어볼까요?',
    )
    expect(situation.getByRole('button', { name: '일상' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(budget.getByRole('button', { name: '5만 원 이하' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(season.getByRole('button', { name: '여름' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(situation.getByRole('button', { name: '출근' }))
    fireEvent.click(budget.getByRole('button', { name: '10만 원 이하' }))
    fireEvent.click(season.getByRole('button', { name: '겨울' }))
    expect(situation.getByRole('button', { name: '일상' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(budget.getByRole('button', { name: '5만 원 이하' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(season.getByRole('button', { name: '여름' }).getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(situation.getByRole('button', { name: '출근' }))
    fireEvent.click(budget.getByRole('button', { name: '예산 지우기' }))
    fireEvent.click(season.getByRole('button', { name: '시즌 지우기' }))
    expect(situation.getByRole('button', { name: '출근' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(budget.getByRole('button', { name: '10만 원 이하' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(season.getByRole('button', { name: '겨울' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('heading', { name: /어떤 룩을/ }).textContent).toContain(
      '나만의 취향으로 엮어볼까요?',
    )
  })

  it('홈에서 선택한 조건을 추천 화면과 실제 추천 요청에 전달한다', async () => {
    openHome()
    fireEvent.click(screen.getByRole('button', { name: '출근' }))
    fireEvent.click(screen.getByRole('button', { name: '5만 원 이하' }))
    fireEvent.click(screen.getByRole('button', { name: '여름' }))
    expect(
      screen.getByRole('heading', { name: /지수님, 오늘은 여름 출근 룩을/ }).textContent,
    ).toContain('5만 원 이하에서 엮어볼까요?')
    fireEvent.click(screen.getByRole('link', { name: /단계별 세트 추천/ }))

    expect(screen.getByRole('button', { name: '여름' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '추천 시작' }))
    await screen.findByText('조건에 맞는 옷이 없어요. 조건을 바꿔 다시 시도해보세요.')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      category: 'TOP',
      situation: 'WORK',
      season: 'SUMMER',
      budget: 50000,
    })
  })

  it('홈에서 해제한 시즌은 비선택 상태로 전달한다', async () => {
    openHome()
    fireEvent.click(screen.getByRole('button', { name: '일상' }))
    fireEvent.click(screen.getByRole('button', { name: '겨울' }))
    fireEvent.click(screen.getByRole('button', { name: '겨울' }))
    fireEvent.click(screen.getByRole('link', { name: /단계별 세트 추천/ }))

    expect(screen.getByRole('button', { name: '겨울' }).getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '추천 시작' }))
    await screen.findByText('조건에 맞는 옷이 없어요. 조건을 바꿔 다시 시도해보세요.')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      category: 'TOP',
      situation: 'DAILY',
    })
  })
})
