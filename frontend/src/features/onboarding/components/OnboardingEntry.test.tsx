import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OnboardingEntry } from './OnboardingEntry'
import { session } from '../../../shared/auth/session'
import {
  readOnboardingDraft,
  resetOnboardingDraft,
  saveOnboardingDraft,
} from '../model/onboardingDraft'
import type { OnboardingDraft } from '../model/onboardingDraft'

function makeDraft(overrides: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return {
    gender: null,
    ageGroup: null,
    heightCm: '',
    weightKg: '',
    fit: null,
    styles: [],
    situations: [],
    step: 1,
    ...overrides,
  }
}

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

  it('기본 정보를 세션 초안에 보관하고 취향 선택 단계로 이동한다', () => {
    render(<OnboardingEntry />)

    fireEvent.click(screen.getByRole('button', { name: '남성' }))
    fireEvent.click(screen.getByRole('button', { name: '30대 이상' }))
    fireEvent.change(screen.getByLabelText('키'), { target: { value: '168.5' } })
    fireEvent.click(screen.getByRole('radio', { name: '오버핏 (OVER)' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))

    expect(readOnboardingDraft()).toEqual({
      gender: 'MALE',
      ageGroup: 'THIRTIES_PLUS',
      heightCm: '168.5',
      weightKg: '',
      fit: 'OVER',
      styles: [],
      situations: [],
      step: 2,
    })
    expect(
      screen.getByRole('progressbar', { name: '온보딩 진행' }).getAttribute('aria-valuenow'),
    ).toBe('2')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('세션에 남아 있는 입력값을 화면에 복원한다', () => {
    saveOnboardingDraft(
      makeDraft({
        gender: 'FEMALE',
        ageGroup: 'LATE_TWENTIES',
        heightCm: '168.5',
        weightKg: '',
        fit: 'STANDARD',
      }),
    )

    render(<OnboardingEntry />)

    expect(screen.getByRole('button', { name: '여성' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '20대 후반' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect((screen.getByLabelText('키') as HTMLInputElement).value).toBe('168.5')
    expect(
      (screen.getByRole('radio', { name: '정핏 (STANDARD)' }) as HTMLInputElement).checked,
    ).toBe(true)
  })

  it('새 로그인에서는 이전 온보딩 초안을 비운다', () => {
    saveOnboardingDraft(
      makeDraft({
        gender: 'FEMALE',
        ageGroup: 'LATE_TWENTIES',
        heightCm: '168',
        weightKg: '55',
        fit: 'STANDARD',
        styles: ['CASUAL_DAILY'],
        situations: ['WORK'],
        step: 2,
      }),
    )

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
      styles: [],
      situations: [],
      step: 1,
    })
    session.signOut()
  })

  it('스타일과 상황을 각각 하나 이상 선택해야 다음 단계로 이동한다', () => {
    render(<OnboardingEntry />)
    fireEvent.click(screen.getByRole('button', { name: '남성' }))
    fireEvent.click(screen.getByRole('button', { name: '20대 후반' }))
    fireEvent.click(screen.getByRole('radio', { name: '정핏 (STANDARD)' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))

    const next = screen.getByRole('button', { name: '다음 단계' }) as HTMLButtonElement
    expect(next.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '캐주얼 데일리' }))
    expect(next.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '출근' }))
    expect(next.disabled).toBe(false)

    fireEvent.click(next)
    expect(screen.getByRole('heading', { name: '퍼스널 컬러를 선택해요' })).toBeTruthy()
    expect(readOnboardingDraft()).toMatchObject({
      styles: ['CASUAL_DAILY'],
      situations: ['WORK'],
      step: 3,
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('이전 단계로 돌아와도 선택한 스타일과 상황을 유지한다', () => {
    saveOnboardingDraft(
      makeDraft({
        gender: 'FEMALE',
        ageGroup: 'EARLY_TWENTIES',
        fit: 'SLIM',
        styles: ['FORMAL_CLASSIC', 'CASUAL_DAILY'],
        situations: ['DATE'],
        step: 2,
      }),
    )

    render(<OnboardingEntry />)
    expect(screen.getByRole('button', { name: '포멀 클래식' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: '캐주얼 데일리' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: '데이트' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: '이전 단계' }))
    expect(screen.getByRole('button', { name: '20대 초반' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))
    expect(screen.getByRole('button', { name: '포멀 클래식' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: '데이트' }).getAttribute('aria-pressed')).toBe('true')
  })
})
