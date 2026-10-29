import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OnboardingEntry } from './OnboardingEntry'
import { session } from '../../../shared/auth/session'
import {
  readOnboardingDraft,
  resetOnboardingDraft,
  saveOnboardingDraft,
} from '../model/onboardingDraft'

beforeEach(() => {
  sessionStorage.clear()
  resetOnboardingDraft()
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('온보딩 기본 정보', () => {
  it('성별, 연령대, 선호 핏을 모두 선택해야 다음 단계 버튼이 활성화된다', () => {
    render(<OnboardingEntry />)

    const next = screen.getByRole('button', { name: '다음 단계' }) as HTMLButtonElement
    expect(next.disabled).toBe(true)
    expect(
      screen.getByRole('progressbar', { name: '온보딩 진행' }).getAttribute('aria-valuenow'),
    ).toBe('1')
    expect(screen.getByLabelText('키').hasAttribute('required')).toBe(false)
    expect(screen.getByLabelText('몸무게').hasAttribute('required')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: '여성' }))
    fireEvent.click(screen.getByRole('button', { name: '20대 초반' }))
    expect(next.disabled).toBe(true)

    fireEvent.click(screen.getByRole('radio', { name: '정핏 (STANDARD)' }))
    expect(next.disabled).toBe(false)
  })

  it('필수 enum을 브라우저 세션에 보관하고 USER-02를 호출하지 않는다', () => {
    render(<OnboardingEntry />)

    fireEvent.click(screen.getByRole('button', { name: '남성' }))
    fireEvent.click(screen.getByRole('button', { name: '30대 이상' }))
    fireEvent.change(screen.getByLabelText('키'), { target: { value: '168.5' } })
    fireEvent.click(screen.getByRole('radio', { name: '오버 (OVER)' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))

    expect(readOnboardingDraft()).toEqual({
      gender: 'MALE',
      ageGroup: 'THIRTIES_PLUS',
      heightCm: '168.5',
      weightKg: '',
      fit: 'OVER',
    })
    expect(screen.getByRole('status').textContent).toContain('전체 저장은 온보딩 마지막')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('세션에 남아 있는 입력값을 화면에 복원한다', () => {
    saveOnboardingDraft({
      gender: 'FEMALE',
      ageGroup: 'LATE_TWENTIES',
      heightCm: '168.5',
      weightKg: '',
      fit: 'STANDARD',
    })

    render(<OnboardingEntry />)

    expect(screen.getByRole('button', { name: '여성' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '20대 후반' }).getAttribute('aria-pressed')).toBe('true')
    expect((screen.getByLabelText('키') as HTMLInputElement).value).toBe('168.5')
    expect(
      (screen.getByRole('radio', { name: '정핏 (STANDARD)' }) as HTMLInputElement).checked,
    ).toBe(true)
  })

  it('새 로그인에서는 이전 온보딩 초안을 비운다', () => {
    saveOnboardingDraft({
      gender: 'FEMALE',
      ageGroup: 'LATE_TWENTIES',
      heightCm: '168',
      weightKg: '55',
      fit: 'STANDARD',
    })

    session.signIn({
      accessToken: 'fresh-onboarding-session',
      expiresIn: 1800,
      onboardingCompleted: false,
    })

    expect(readOnboardingDraft()).toEqual({
      gender: null,
      ageGroup: null,
      heightCm: '',
      weightKg: '',
      fit: null,
    })
    session.signOut()
  })
})
