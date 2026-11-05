import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DevOnboardingSkip } from './DevOnboardingSkip'
import { saveOnboarding } from '../api'

vi.mock('../api', () => ({ saveOnboarding: vi.fn() }))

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

describe('DevOnboardingSkip', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('임시값을 저장하고 홈으로 이동한다', async () => {
    vi.mocked(saveOnboarding).mockResolvedValue({ onboardingCompleted: true })
    renderSkip()

    fireEvent.click(screen.getByRole('button', { name: '[DEV] 온보딩 건너뛰기' }))

    expect(await screen.findByRole('heading', { name: '홈 화면' })).toBeTruthy()
    expect(saveOnboarding).toHaveBeenCalledWith(
      expect.objectContaining({ personalFit: 'STANDARD', personalColor: 'SPRING_LIGHT' }),
    )
  })

  it('저장에 실패하면 오류를 보여주고 온보딩에 남는다', async () => {
    vi.mocked(saveOnboarding).mockRejectedValue(new Error('실패'))
    renderSkip()

    fireEvent.click(screen.getByRole('button', { name: '[DEV] 온보딩 건너뛰기' }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: '홈 화면' })).toBeNull()
  })
})
