import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ONBOARDING_DRAFT_STORAGE_KEY } from './storageKeys'

beforeEach(() => {
  sessionStorage.clear()
  vi.resetModules()
})

describe('세션 복원과 보관', () => {
  it('새 로그인은 토큰과 만료만 저장하고 재로딩 시 서버 확인을 기다린다', async () => {
    const { session } = await import('./session')
    sessionStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, '{"gender":"FEMALE"}')
    session.signIn({ accessToken: 'stored-token', expiresIn: 1800, onboardingCompleted: true })
    expect(sessionStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY)).toBeNull()
    const stored = JSON.parse(sessionStorage.getItem('loom.access-session')!)
    expect(stored).toEqual({ accessToken: 'stored-token', expiresAt: expect.any(Number) })
    vi.resetModules()
    const { session: restored } = await import('./session')
    expect(restored.getSnapshot()).toMatchObject({ status: 'checking', onboardingCompleted: false })
    restored.verify('stored-token', true)
    expect(restored.getSnapshot()).toMatchObject({
      status: 'authenticated',
      onboardingCompleted: true,
    })
    restored.signOut()
    expect(sessionStorage.getItem('loom.access-session')).toBeNull()
  })

  it('로그아웃하면 현재 탭의 온보딩 초안도 지운다', async () => {
    const { session } = await import('./session')
    session.signIn({ accessToken: 'draft-token', expiresIn: 1800, onboardingCompleted: false })
    sessionStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, '{"gender":"MALE"}')
    session.signOut()
    expect(sessionStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY)).toBeNull()
  })

  it.each(['not-json', JSON.stringify({ accessToken: 'expired', expiresAt: 1 })])(
    '손상되거나 만료된 저장값은 로그인으로 돌린다',
    async (value) => {
      sessionStorage.setItem('loom.access-session', value)
      const { session } = await import('./session')
      expect(session.getSnapshot().status).toBe('anonymous')
    },
  )

  it('브라우저 저장소를 사용할 수 없어도 메모리 로그인이 동작한다', async () => {
    const { session } = await import('./session')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    session.signIn({ accessToken: 'memory-token', expiresIn: 1800, onboardingCompleted: false })
    expect(session.getSnapshot().status).toBe('authenticated')
    spy.mockRestore()
  })
})
