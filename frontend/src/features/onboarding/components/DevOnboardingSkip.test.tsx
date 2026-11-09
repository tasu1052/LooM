import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DevOnboardingSkip } from './DevOnboardingSkip'
import { getOnboardingLooks, saveOnboarding } from '../api'

vi.mock('../api', () => ({
  MIN_LOOKS: 3,
  getOnboardingLooks: vi.fn(),
  saveOnboarding: vi.fn(),
}))

function renderSkip() {
  render(
    <MemoryRouter initialEntries={['/onboarding']}>
      <Routes>
        <Route path="/onboarding" element={<DevOnboardingSkip />} />
        <Route path="/home" element={<h1>홈 화면</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

const looks = [1, 2, 3, 4].map((lookId) => ({ lookId, imageUrl: 'http://img' }))

describe('DevOnboardingSkip', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('앞쪽 사진 3장과 임시값을 저장하고 홈으로 이동한다', async () => {
    vi.mocked(getOnboardingLooks).mockResolvedValue(looks)
    vi.mocked(saveOnboarding).mockResolvedValue({ onboardingCompleted: true })
    renderSkip()

    fireEvent.click(screen.getByRole('button', { name: '[DEV] 온보딩 건너뛰기' }))

    expect(await screen.findByRole('heading', { name: '홈 화면' })).toBeTruthy()
    expect(saveOnboarding).toHaveBeenCalledWith(
      expect.objectContaining({ lookIds: [1, 2, 3], personalColor: 'SPRING_LIGHT' }),
    )
  })

  it('사진이 3장보다 적으면 오류를 보여주고 온보딩에 남는다', async () => {
    vi.mocked(getOnboardingLooks).mockResolvedValue(looks.slice(0, 2))
    renderSkip()

    fireEvent.click(screen.getByRole('button', { name: '[DEV] 온보딩 건너뛰기' }))

    expect((await screen.findByRole('alert')).textContent).toContain('코디 사진이 부족해요')
    expect(saveOnboarding).not.toHaveBeenCalled()
  })
})
