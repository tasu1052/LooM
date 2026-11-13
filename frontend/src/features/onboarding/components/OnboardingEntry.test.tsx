import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
import { ONBOARDING_DRAFT_STORAGE_KEY } from '../../../shared/auth/storageKeys'

function mockLooks() {
  const fetchMock = fetch as ReturnType<typeof vi.fn>
  fetchMock.mockImplementationOnce(async () =>
    Response.json({
      data: [11, 12, 13, 14].map((lookId) => ({ lookId, imageUrl: `http://img/${lookId}` })),
    }),
  )
}

function makeDraft(overrides: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return {
    heightCm: '',
    weightKg: '',
    fit: null,
    lookIds: [],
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

    const next = screen.getByRole('button', { name: '다음' }) as HTMLButtonElement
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
    fireEvent.click(screen.getByRole('button', { name: '다음' }))

    expect(readOnboardingDraft()).toEqual({
      heightCm: '168.5',
      weightKg: '',
      fit: 'OVER',
      lookIds: [],
      step: 2,
    })
    expect(screen.getByRole('heading', { name: '선호하는 스타일을 골라주세요' })).toBeTruthy()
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
        lookIds: [11, 12, 13],
        step: 1,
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
      lookIds: [],
      step: 1,
    })
    session.signOut()
  })

  it('키 · 몸무게가 범위 밖이면 다음으로 가지 않고 안내한다', () => {
    renderEntry()
    fireEvent.click(screen.getByRole('radio', { name: '정핏 (STANDARD)' }))

    fireEvent.change(screen.getByLabelText('몸무게'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: '다음' }))
    expect(screen.getByRole('status').textContent).toContain('30~200kg')
    expect(readOnboardingDraft().step).toBe(1)

    fireEvent.change(screen.getByLabelText('몸무게'), { target: { value: '60' } })
    fireEvent.change(screen.getByLabelText('키'), { target: { value: '90' } })
    fireEvent.click(screen.getByRole('button', { name: '다음' }))
    expect(screen.getByRole('status').textContent).toContain('100~250cm')
    expect(readOnboardingDraft().step).toBe(1)

    // 둘 다 범위 밖이면 두 안내가 한 번에 나온다 (USER-TC-08, -175)
    fireEvent.change(screen.getByLabelText('몸무게'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: '다음' }))
    expect(screen.getByRole('status').textContent).toContain('100~250cm')
    expect(screen.getByRole('status').textContent).toContain('30~200kg')
    expect(readOnboardingDraft().step).toBe(1)
  })

  it('온보딩 중에 로그아웃할 수 있다', async () => {
    session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
    const fetchMock = fetch as ReturnType<typeof vi.fn>
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    renderEntry()

    // 모바일 · 데스크톱 버튼이 CSS 로 나뉘어 있어 둘 다 잡힌다
    fireEvent.click(screen.getAllByRole('button', { name: '로그아웃' })[0])

    await waitFor(() => expect(session.getSnapshot().accessToken).toBeNull())
    expect(String(fetchMock.mock.calls[0][0])).toContain('/auth/logout')
  })

  it('사진을 3장 이상 골라야 퍼스널 컬러로 이동한다', async () => {
    session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
    mockLooks()
    renderEntry()
    fireEvent.click(screen.getByRole('radio', { name: '정핏 (STANDARD)' }))
    fireEvent.click(screen.getByRole('button', { name: '다음' }))

    const next = screen.getByRole('button', { name: '다음' }) as HTMLButtonElement
    fireEvent.click(await screen.findByRole('button', { name: '코디 01' }))
    fireEvent.click(screen.getByRole('button', { name: '코디 02' }))
    expect(next.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '코디 03' }))
    expect(next.disabled).toBe(false)
    fireEvent.click(next)

    expect(screen.getByRole('heading', { name: '퍼스널 컬러 진단 단계' })).toBeTruthy()
    expect(readOnboardingDraft()).toMatchObject({ lookIds: [11, 12, 13], step: 3 })
  })

  it('이전 단계로 돌아와도 선택한 사진을 유지한다', async () => {
    session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
    mockLooks()
    saveOnboardingDraft(makeDraft({ fit: 'SLIM', step: 2 }))

    renderEntry()
    fireEvent.click(await screen.findByRole('button', { name: '코디 01' }))
    fireEvent.click(screen.getByRole('button', { name: '이전' }))
    expect((screen.getByRole('radio', { name: '슬림핏 (SLIM)' }) as HTMLInputElement).checked).toBe(
      true,
    )
    mockLooks()
    fireEvent.click(screen.getByRole('button', { name: '다음' }))
    expect(
      (await screen.findByRole('button', { name: '코디 01' })).getAttribute('aria-pressed'),
    ).toBe('true')
  })

  it('사진을 불러오지 못하면 다시 시도할 수 있다', async () => {
    const fetchMock = fetch as ReturnType<typeof vi.fn>
    fetchMock.mockRejectedValueOnce(new Error('network'))
    session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
    saveOnboardingDraft(makeDraft({ fit: 'SLIM', step: 2 }))

    renderEntry()
    expect((await screen.findByRole('alert')).textContent).toContain('사진을 불러오지 못했어요')
    mockLooks()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))

    expect(await screen.findByRole('button', { name: '코디 01' })).toBeTruthy()
  })

  it('이전 버전 초안의 styles 와 photoSelection 은 무시한다', () => {
    sessionStorage.setItem(
      ONBOARDING_DRAFT_STORAGE_KEY,
      JSON.stringify({
        ...makeDraft({ fit: 'SLIM', step: 2 }),
        lookIds: undefined,
        styles: ['CASUAL_DAILY'],
        situations: ['WORK'],
        photoSelection: { page: 0, selectedByPage: [[1], [], [], [], []] },
      }),
    )

    expect(readOnboardingDraft()).toEqual(makeDraft({ fit: 'SLIM', step: 2 }))
  })
})

describe('온보딩 저장 (USER-02)', () => {
  const completedDraft = () =>
    makeDraft({
      heightCm: '172.5',
      weightKg: '',
      fit: 'STANDARD',
      lookIds: [11, 12, 13],
      step: 3,
    })

  beforeEach(() => {
    session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
    saveOnboardingDraft(completedDraft())
  })

  it('서버가 사진을 거절하면 사진 선택으로 돌아가 다시 고른다', async () => {
    const fetchMock = fetch as ReturnType<typeof vi.fn>
    fetchMock.mockResolvedValueOnce(
      Response.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'x',
            fields: [{ field: 'lookIds', reason: '고를 수 없는 사진이 있습니다' }],
          },
        },
        { status: 400 },
      ),
    )
    mockLooks()

    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '진단 결과 저장' }))

    expect(await screen.findByRole('button', { name: '코디 01' })).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('다시 골라주세요')
    expect(readOnboardingDraft()).toMatchObject({ lookIds: [], step: 2 })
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
      lookIds: [11, 12, 13],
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
