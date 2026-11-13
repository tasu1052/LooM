import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { AppRouter } from './router'
import { AuthProvider } from './providers/AuthProvider'
import { ToastProvider } from '../shared/ui/Toast'
import { session } from '../shared/auth/session'
import { apiRequest } from '../shared/api/client'

const login = (complete: boolean, expiresIn = 1800) =>
  session.signIn({ accessToken: 'route-token', expiresIn, onboardingCompleted: complete })
function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  session.signOut()
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('라우트 접근 제어', () => {
  it('개발 홈 미리보기는 로그인과 프로필 API 없이 표시된다', async () => {
    open('/dev/home')
    // 지연 로딩 화면이라 전체 테스트 부하에서 기본 1초를 넘길 수 있다
    expect(await screen.findByRole('heading', { name: /지수님/ }, { timeout: 4000 })).toBeDefined()
    expect(fetch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '데이트' }))
    expect(screen.getByRole('heading', { name: /데이트 룩을/ })).toBeDefined()
  })
  it.each(['/home', '/recommend', '/closet', '/mypage'])(
    '미로그인의 %s 접근을 차단한다',
    async (path) => {
      open(path)
      expect(await screen.findByRole('heading', { name: '로그인' })).toBeDefined()
    },
  )
  it('공통 내비게이션의 메뉴가 실제 보호 경로에 연결된다', async () => {
    login(true)
    const profile = {
      email: 'user@example.com',
      username: '민우',
      information: {
        gender: 'MALE',
        ageGroup: 'EARLY_TWENTIES',
        heightCm: null,
        weightKg: null,
        personalFit: 'STANDARD',
        personalColor: 'SPRING_LIGHT',
      },
      styles: { CASUAL_BASIC: 1 },
      situations: ['DAILY'],
      onboardingCompleted: true,
    }
    // Response body 는 한 번만 읽을 수 있어 호출마다 새로 만든다. 옷장은 CLOSET-01 응답
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) =>
        Promise.resolve(
          String(input).startsWith('/api/closet') || String(input).startsWith('/api/outfits')
            ? Response.json({
                data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
              })
            : Response.json({ data: profile }),
        ),
      ),
    )
    open('/')
    await screen.findByRole('heading', { name: /오늘은 어떤 룩을/ })
    fireEvent.click(screen.getByRole('link', { name: '옷장' }))
    expect(await screen.findByRole('heading', { name: '나의 옷장' })).toBeDefined()
    fireEvent.click(screen.getByRole('link', { name: '마이페이지' }))
    expect(await screen.findByRole('heading', { name: '민우님' })).toBeDefined()
    fireEvent.click(screen.getByRole('link', { name: '추천' }))
    // 최초 진입 시 추천 화면과 Motion 모듈을 지연 로드한다. 기본 1초로는 콜드 로드가 실패할 수 있다.
    expect(
      await screen.findByRole('heading', { name: '어떤 순서로 엮어볼까요?' }, { timeout: 5000 }),
    ).toBeDefined()
  })
  it('미로그인은 / 에서 랜딩을 보고 시작하기 · 로그인으로 이동한다', async () => {
    const view = open('/')
    expect(await screen.findByRole('heading', { level: 1, name: /Your taste/ })).toBeDefined()
    expect(screen.queryByRole('navigation', { name: '주요 메뉴' })).toBeNull()
    fireEvent.click(screen.getAllByRole('link', { name: '내 취향 엮기 시작' })[0])
    expect(await screen.findByRole('heading', { name: '회원가입' })).toBeDefined()
    view.unmount()

    open('/')
    fireEvent.click(await screen.findByRole('link', { name: 'Log in' }))
    expect(await screen.findByRole('heading', { name: '로그인' })).toBeDefined()
  })
  it.each(['/login', '/signup'])('%s 왼쪽 위 로고는 랜딩으로 이동한다', async (path) => {
    open(path)
    fireEvent.click(await screen.findByRole('link', { name: 'Loom 홈' }))
    expect(await screen.findByRole('heading', { level: 1, name: /Your taste/ })).toBeDefined()
  })
  it('랜딩의 Start 는 회원가입, 소개 메뉴는 같은 페이지 섹션으로 연결된다', async () => {
    open('/')
    const start = await screen.findByRole('link', { name: 'Start' })
    expect(start.getAttribute('href')).toBe('/signup')
    const menu = screen.getByRole('navigation', { name: '서비스 소개' })
    for (const id of ['taste', 'recommend', 'wardrobe', 'try-on']) {
      expect(menu.querySelector(`a[href="#${id}"]`)).not.toBeNull()
      expect(document.getElementById(id)).not.toBeNull()
    }
  })
  it('미완료 사용자는 홈 대신 온보딩으로 이동한다', async () => {
    login(false)
    open('/')
    expect(await screen.findByRole('heading', { name: '기본 정보를 알려주세요' })).toBeDefined()
    expect(screen.queryByRole('navigation')).toBeNull()
  })
  it('완료 사용자는 로그인 대신 홈으로 이동한다', async () => {
    login(true)
    open('/login')
    expect(await screen.findByRole('heading', { name: /오늘은 어떤 룩을/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /^로그아웃$/ })).toBeNull()
  })
  it('상단 로그아웃은 서버에 요청하고 로그인 화면으로 이동한다', async () => {
    login(true)
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    open('/home')
    fireEvent.click(await screen.findByRole('button', { name: '상단 로그아웃' }))
    expect(await screen.findByRole('heading', { name: '로그인' })).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    )
    expect(session.getSnapshot().status).toBe('anonymous')
  })
  it('공개 인증 경로와 없는 경로를 렌더링한다', async () => {
    const view = open('/signup')
    expect(await screen.findByRole('heading', { name: '회원가입' })).toBeDefined()
    view.unmount()
    open('/missing')
    expect(await screen.findByRole('heading', { name: '페이지를 찾을 수 없어요' })).toBeDefined()
    // 비로그인 404 에는 로그인용 셸(네비 · 로그아웃)이 보이지 않는다 (S15P31A104-138)
    expect(screen.queryByRole('button', { name: '상단 로그아웃' })).toBeNull()
    expect(screen.queryByRole('link', { name: '옷장' })).toBeNull()
  })
  it('/outfits/new 는 내 코디로 보낸다 (S15P31A104-179)', async () => {
    login(true)
    vi.mocked(fetch).mockImplementation(async (input) =>
      Response.json({
        data: String(input).startsWith('/api/outfits')
          ? { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 }
          : { onboardingCompleted: true },
      }),
    )
    open('/outfits/new')
    expect(await screen.findByRole('link', { name: '실시간 착장 시작' })).toBeDefined()
  })

  it('서버의 온보딩 미완료 판정을 반영해 보호 화면을 벗어난다', async () => {
    login(true)
    open('/')
    await screen.findByRole('heading', { name: /오늘은 어떤 룩을/ })
    act(() => session.requireOnboarding('route-token'))
    expect(await screen.findByRole('heading', { name: '기본 정보를 알려주세요' })).toBeDefined()
  })
  it('보호 API의 403 ONBOARDING_REQUIRED 응답이면 온보딩으로 이동한다', async () => {
    login(true)
    open('/recommend')
    await screen.findByRole('heading', { name: '어떤 순서로 엮어볼까요?' })
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { error: { code: 'ONBOARDING_REQUIRED', message: '온보딩을 완료해주세요.' } },
            { status: 403 },
          ),
        ),
    )

    await act(async () => {
      await expect(apiRequest('/recommendations')).rejects.toMatchObject({
        status: 403,
        code: 'ONBOARDING_REQUIRED',
      })
    })
    expect(await screen.findByRole('heading', { name: '기본 정보를 알려주세요' })).toBeDefined()
  })
  it('탭 복귀 시 만료된 세션을 비운다', async () => {
    login(true, 1)
    open('/')
    await screen.findByRole('heading', { name: /오늘은 어떤 룩을/ })
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 2000)
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    vi.useRealTimers()
    await waitFor(() => expect(session.getSnapshot().status).toBe('anonymous'))
  })
})
