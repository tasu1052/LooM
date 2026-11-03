import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OnboardingEntry, type PersonalColorStepProps } from './OnboardingEntry'
import { session } from '../../../shared/auth/session'
import {
  readOnboardingDraft,
  resetOnboardingDraft,
  saveOnboardingDraft,
} from '../model/onboardingDraft'
import type { OnboardingDraft } from '../model/onboardingDraft'

function makeDraft(overrides: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return {
    heightCm: '',
    weightKg: '',
    fit: null,
    styles: [],
    situations: [],
    step: 1,
    ...overrides,
  }
}

function StubPersonalColorStep({
  onBack,
  onConfirm,
  confirming,
  confirmError,
}: PersonalColorStepProps) {
  return (
    <main>
      <h1>퍼스널 컬러 진단 단계</h1>
      {confirmError && <p role="alert">{confirmError}</p>}
      <button type="button" disabled={confirming} onClick={() => onConfirm('SPRING_BRIGHT')}>
        진단 결과 저장
      </button>
      <button type="button" onClick={onBack}>
        이전 단계
      </button>
    </main>
  )
}

function renderEntry() {
  return render(
    <MemoryRouter initialEntries={['/onboarding']}>
      <Routes>
        <Route
          path="/onboarding"
          element={
            <OnboardingEntry
              renderPersonalColorStep={(props) => <StubPersonalColorStep {...props} />}
            />
          }
        />
        <Route path="/home" element={<p>메인 홈</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  sessionStorage.clear()
  resetOnboardingDraft()
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
})

describe('온보딩 기본 정보', () => {
  it('가입 때 입력한 성별·연령대는 다시 묻지 않고 선호 핏을 선택해야 다음 단계로 이동한다', () => {
    renderEntry()

    const next = screen.getByRole('button', { name: '다음 단계' }) as HTMLButtonElement
    expect(next.disabled).toBe(true)
    expect(
      screen.getByRole('progressbar', { name: '온보딩 진행' }).getAttribute('aria-valuenow'),
    ).toBe('1')
    expect(screen.getByLabelText('키').hasAttribute('required')).toBe(false)
    expect(screen.getByLabelText('몸무게').hasAttribute('required')).toBe(false)

    expect(screen.queryByText('성별')).toBeNull()
    expect(screen.queryByText('연령대')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: '정핏 (STANDARD)' }))
    expect(next.disabled).toBe(false)
  })

  it('기본 정보를 세션 초안에 보관하고 취향 선택 단계로 이동한다', () => {
    renderEntry()

    fireEvent.change(screen.getByLabelText('키'), { target: { value: '168.5' } })
    fireEvent.click(screen.getByRole('radio', { name: '오버핏 (OVER)' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))

    expect(readOnboardingDraft()).toEqual({
      heightCm: '168.5',
      weightKg: '',
      fit: 'OVER',
      styles: [],
      situations: [],
      step: 2,
    })
    expect(screen.getByRole('heading', { name: '선호하는 스타일을 골라주세요' })).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('세션에 남아 있는 입력값을 화면에 복원한다', () => {
    saveOnboardingDraft(
      makeDraft({
        heightCm: '168.5',
        weightKg: '',
        fit: 'STANDARD',
      }),
    )

    renderEntry()

    expect((screen.getByLabelText('키') as HTMLInputElement).value).toBe('168.5')
    expect(
      (screen.getByRole('radio', { name: '정핏 (STANDARD)' }) as HTMLInputElement).checked,
    ).toBe(true)
  })

  it('새 로그인에서는 이전 온보딩 초안을 비운다', () => {
    saveOnboardingDraft(
      makeDraft({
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
      heightCm: '',
      weightKg: '',
      fit: null,
      styles: [],
      situations: [],
      step: 1,
    })
    session.signOut()
  })

  it('옷 선택 5화면 후 상황 선택 없이 퍼스널 컬러로 이동한다', () => {
    renderEntry()
    fireEvent.click(screen.getByRole('radio', { name: '정핏 (STANDARD)' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))

    for (const id of ['01', '10', '19', '28', '37']) {
      expect(
        (
          screen.getByRole('button', {
            name: id === '37' ? '선택 완료' : '다음',
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: `옷 ${id}` }))
      fireEvent.click(screen.getByRole('button', { name: id === '37' ? '선택 완료' : '다음' }))
    }
    expect(screen.getByRole('heading', { name: '퍼스널 컬러 진단 단계' })).toBeTruthy()
    expect(screen.queryByText('자주 입는 상황')).toBeNull()
    expect(readOnboardingDraft()).toMatchObject({
      photoSelection: { page: 4, selectedByPage: [[1], [10], [19], [28], [37]] },
      situations: [],
      step: 3,
    })
    expect(fetch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '이전 단계' }))
    expect(screen.getByRole('button', { name: '옷 37' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('이전 단계로 돌아와도 선택한 옷을 유지한다', () => {
    saveOnboardingDraft(
      makeDraft({
        fit: 'SLIM',
        styles: ['FORMAL_CLASSIC', 'CASUAL_DAILY'],
        situations: ['DATE'],
        step: 2,
      }),
    )

    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '옷 01' }))
    fireEvent.click(screen.getByRole('button', { name: '이전' }))
    expect((screen.getByRole('radio', { name: '슬림핏 (SLIM)' }) as HTMLInputElement).checked).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('button', { name: '다음 단계' }))
    expect(screen.getByRole('button', { name: '옷 01' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('온보딩 저장 (USER-02)', () => {
  const completedDraft = () =>
    makeDraft({
      heightCm: '172.5',
      weightKg: '',
      fit: 'STANDARD',
      styles: ['CASUAL_DAILY'],
      situations: ['WORK', 'DAILY'],
      step: 3,
    })

  beforeEach(() => {
    session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
    saveOnboardingDraft(completedDraft())
  })

  it('목업 옷 ID는 저장 API가 준비되기 전 실제 계정에 저장하지 않는다', async () => {
    saveOnboardingDraft(
      makeDraft({
        fit: 'STANDARD',
        situations: ['WORK'],
        step: 3,
        photoSelection: { page: 4, selectedByPage: [[1], [10], [19], [28], [37]] },
      }),
    )
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '진단 결과 저장' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
    expect(session.getSnapshot().onboardingCompleted).toBe(false)
  })

  it('진단 결과 확인 후 저장하면 ①②③을 한 번에 PUT 하고 홈으로 이동한다', async () => {
    const fetchMock = fetch as ReturnType<typeof vi.fn>
    fetchMock.mockResolvedValueOnce(Response.json({ data: { onboardingCompleted: true } }))

    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '진단 결과 저장' }))

    expect(await screen.findByText('메인 홈')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/users/onboarding')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(String(init.body))).toEqual({
      heightCm: 172.5,
      weightKg: null,
      personalFit: 'STANDARD',
      styles: ['CASUAL_DAILY'],
      situations: ['WORK', 'DAILY'],
      personalColor: 'SPRING_BRIGHT',
    })
    expect(session.getSnapshot().onboardingCompleted).toBe(true)
    expect(readOnboardingDraft()).toEqual(makeDraft())
  })

  it('저장에 실패하면 오류를 보여주고 단계를 유지한다', async () => {
    const fetchMock = fetch as ReturnType<typeof vi.fn>
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: { code: 'INTERNAL_ERROR', message: '서버 오류가 발생했어요.' } },
        { status: 500 },
      ),
    )

    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '진단 결과 저장' }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '퍼스널 컬러 진단 단계' })).toBeTruthy()
    expect(session.getSnapshot().onboardingCompleted).toBe(false)
    expect(readOnboardingDraft()).toMatchObject({ step: 3 })
  })
})
