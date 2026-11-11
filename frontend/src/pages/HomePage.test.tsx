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
    const budget = within(screen.getByRole('group', { name: '예산 (옷 한 벌 기준)' }))
    const season = within(screen.getByRole('group', { name: '시즌' }))

    fireEvent.click(season.getByRole('button', { name: '여름' }))
    expect(screen.getByRole('heading', { name: /여름 룩을/ })).toBeTruthy()
    fireEvent.click(situation.getByRole('button', { name: '일상' }))
    fireEvent.click(budget.getByRole('button', { name: '5만 원 미만' }))
    expect(
      screen.getByRole('heading', {
        name: '지수님, 오늘은 여름 일상 룩을 5만 원 미만에서 엮어볼까요?',
      }),
    ).toBeTruthy()
    expect(situation.getByRole('button', { name: '일상' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(budget.getByRole('button', { name: '5만 원 미만' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(season.getByRole('button', { name: '여름' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(situation.getByRole('button', { name: '출근' }))
    fireEvent.click(budget.getByRole('button', { name: '10만 원 미만' }))
    fireEvent.click(season.getByRole('button', { name: '겨울' }))
    expect(situation.getByRole('button', { name: '일상' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(budget.getByRole('button', { name: '5만 원 미만' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(season.getByRole('button', { name: '여름' }).getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(situation.getByRole('button', { name: '출근' }))
    fireEvent.click(budget.getByRole('button', { name: '예산 지우기' }))
    fireEvent.click(season.getByRole('button', { name: '시즌 지우기' }))
    expect(situation.getByRole('button', { name: '출근' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(budget.getByRole('button', { name: '10만 원 미만' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(season.getByRole('button', { name: '겨울' }).getAttribute('aria-pressed')).toBe('false')
    expect(
      screen.getByRole('heading', { name: '지수님, 오늘은 어떤 룩을 엮어볼까요?' }),
    ).toBeTruthy()
    // 아무것도 안 고르면 고르지 않아도 된다고 안내하고, 고른 줄에만 지우기가 보인다
    expect(screen.getByText(/고르지 않아도 지수님의 취향 실타래로/)).toBeTruthy()
    expect(budget.queryByRole('button', { name: '예산 지우기' })).toBeNull()
  })

  it('홈에서 선택한 조건을 추천 화면과 실제 추천 요청에 전달한다', async () => {
    openHome()
    fireEvent.click(screen.getByRole('button', { name: '출근' }))
    fireEvent.click(screen.getByRole('button', { name: '5만 원 미만' }))
    fireEvent.click(screen.getByRole('button', { name: '여름' }))
    expect(
      screen.getByRole('heading', {
        name: '지수님, 오늘은 여름 출근 룩을 5만 원 미만에서 엮어볼까요?',
      }),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: /단계별 세트 추천/ }))

    expect(screen.getByRole('heading', { name: '어떤 순서로 엮어볼까요?' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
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

    expect(screen.getByRole('heading', { name: '어떤 순서로 엮어볼까요?' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await screen.findByText('조건에 맞는 옷이 없어요. 조건을 바꿔 다시 시도해보세요.')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      category: 'TOP',
      situation: 'DAILY',
    })
  })
})

describe('홈 문장의 이름', () => {
  const profile = (username: string) =>
    Response.json({
      data: {
        email: 'me@loom.test',
        username,
        information: {},
        styles: null,
        situations: [],
        onboardingCompleted: true,
      },
    })

  function openRealHome() {
    return render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
  }

  it('이름이 오기 전에는 문장을 숨겼다가 이름과 함께 한 번에 보여주고, 이름을 기억한다', async () => {
    fetchMock.mockReset()
    fetchMock.mockResolvedValueOnce(profile('루미'))
    openRealHome()
    expect(screen.getByRole('heading', { busy: true })).toBeTruthy()

    expect(await screen.findByRole('heading', { name: /^루미님, 오늘은/ })).toBeTruthy()
    expect(screen.getByRole('heading').getAttribute('data-pending')).toBeNull()
    cleanup()

    // 다시 들어오면 기억해 둔 이름으로 바로 그린다
    fetchMock.mockResolvedValueOnce(profile('루미'))
    openRealHome()
    expect(screen.getByRole('heading', { name: /^루미님, 오늘은/ })).toBeTruthy()
  })

  it('이름이 늦으면 이름 없이 먼저 보여주고, 이름이 오면 채운다', async () => {
    fetchMock.mockReset()
    let respond: (value: Response) => void = () => {}
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (respond = resolve)))
    openRealHome()
    expect(screen.getByRole('heading', { busy: true })).toBeTruthy()

    expect(
      await screen.findByRole('heading', { name: /^오늘은 어떤 룩을/ }, { timeout: 3000 }),
    ).toBeTruthy()
    respond(profile('루미'))
    expect(await screen.findByRole('heading', { name: /^루미님, 오늘은/ })).toBeTruthy()
  })

  it('이름을 못 받아도 이름 없이 문장을 보여준다', async () => {
    fetchMock.mockReset()
    fetchMock.mockRejectedValueOnce(new TypeError('network'))
    openRealHome()
    expect(await screen.findByRole('heading', { name: /^오늘은 어떤 룩을/ })).toBeTruthy()
  })

  it('로그아웃하면 기억한 이름을 지운다', async () => {
    fetchMock.mockReset()
    fetchMock.mockResolvedValueOnce(profile('루미'))
    openRealHome()
    await screen.findByRole('heading', { name: /^루미님/ })
    cleanup()

    session.signOut()
    session.signIn({ accessToken: 'other', expiresIn: 1800, onboardingCompleted: true })
    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    openRealHome()
    expect(screen.getByRole('heading', { busy: true })).toBeTruthy()
  })
})
