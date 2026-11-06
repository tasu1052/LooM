import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { MypageEntry, type MypageServices } from './MypageEntry'
import type { UserProfile } from '../types'

const fetchMock = vi.fn<typeof fetch>()

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다
const dialogProto = HTMLDialogElement.prototype
dialogProto.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
dialogProto.close ??= function (this: HTMLDialogElement) {
  this.open = false
}

function withdrawServices(withdraw: () => Promise<void>): MypageServices {
  return {
    getProfile: async () => profile as UserProfile,
    updateProfile: async () => {},
    changePassword: async () => {},
    signOut: () => {},
    withdraw,
  }
}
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
  styles: ['CASUAL_DAILY'],
  situations: ['WORK'],
  onboardingCompleted: true,
  provider: 'EMAIL',
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: true })
})

afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
})

describe('마이페이지 조회', () => {
  it('USER-01에서 받은 프로필을 표시한다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    render(<MypageEntry />)
    expect(await screen.findByRole('heading', { name: '민우님' })).toBeTruthy()
    expect(screen.getByText('user@example.com')).toBeTruthy()
    expect(screen.getByText('캐주얼 데일리')).toBeTruthy()
    expect(screen.getByText('출근')).toBeTruthy()
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer test-token',
    )
  })

  it('조회 실패 후 다시 시도할 수 있다', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(Response.json({ data: profile }))
    render(<MypageEntry />)
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByRole('heading', { name: '민우님' })).toBeTruthy()
  })

  it('계정 화살표로 기본 정보를 열고 닫는다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    render(<MypageEntry />)
    await screen.findByRole('heading', { name: '민우님' })
    const account = screen.getByRole('button', { name: '계정 기본 정보' })
    expect(screen.queryByText('키 / 몸무게')).toBeNull()
    fireEvent.click(account)
    expect(screen.getByText('키 / 몸무게')).toBeTruthy()
    expect(account.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(account)
    expect(screen.queryByText('키 / 몸무게')).toBeNull()
  })

  it('프로필 수정 시 변경된 항목만 전송하고 저장된 정보를 다시 조회한다', async () => {
    const updated = { ...profile, username: '새 이름', styles: ['CASUAL_DAILY', 'FORMAL_CLASSIC'] }
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockResolvedValueOnce(Response.json({ data: updated }))
      .mockResolvedValueOnce(Response.json({ data: updated }))
    render(<MypageEntry />)
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.click(screen.getByRole('button', { name: '프로필 수정' }))
    fireEvent.change(screen.getByLabelText('닉네임'), { target: { value: '새 이름' } })
    fireEvent.click(screen.getByRole('button', { name: '포멀 클래식' }))
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('heading', { name: '새 이름님' })).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/users')
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      username: '새 이름',
      styles: ['CASUAL_DAILY', 'FORMAL_CLASSIC'],
    })
    expect(fetchMock.mock.calls[2][0]).toBe('/api/users')
  })

  it('프로필 저장에 실패하면 입력을 유지하고 성공으로 표시하지 않는다', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockRejectedValueOnce(new Error('network'))
    render(<MypageEntry />)
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.click(screen.getByRole('button', { name: '프로필 수정' }))
    fireEvent.change(screen.getByLabelText('닉네임'), { target: { value: '새 이름' } })
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect((screen.getByLabelText('닉네임') as HTMLInputElement).value).toBe('새 이름')
    expect(screen.queryByText('프로필을 저장했어요.')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('소셜 회원에게는 비밀번호 변경 메뉴를 보여주지 않는다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { ...profile, provider: 'KAKAO' } }))
    render(<MypageEntry />)
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.click(screen.getByRole('button', { name: '계정 기본 정보' }))
    expect(screen.queryByRole('button', { name: '비밀번호 변경' })).toBeNull()
  })

  it('회원 탈퇴는 확인 팝업에서 확인해야 진행한다', async () => {
    const withdraw = vi.fn(async () => {})
    render(<MypageEntry services={withdrawServices(withdraw)} />)
    await screen.findByRole('heading', { name: '민우님' })

    fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }))
    expect(withdraw).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))

    expect(withdraw).toHaveBeenCalledTimes(1)
  })

  it('회원 탈퇴를 취소하면 호출하지 않고 팝업을 닫는다', async () => {
    const withdraw = vi.fn(async () => {})
    render(<MypageEntry services={withdrawServices(withdraw)} />)
    await screen.findByRole('heading', { name: '민우님' })

    fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }))
    fireEvent.click(screen.getByRole('button', { name: '취소' }))

    expect(withdraw).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: '탈퇴하기' })).toBeNull()
  })

  it('회원 탈퇴 실패는 팝업에 오류를 보여주고 다시 시도할 수 있다', async () => {
    const withdraw = vi.fn(async () => {
      throw new Error('실패')
    })
    render(<MypageEntry services={withdrawServices(withdraw)} />)
    await screen.findByRole('heading', { name: '민우님' })

    fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }))
    fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))

    expect((await screen.findByRole('alert')).textContent).toContain('탈퇴하지 못했어요')
    expect(screen.getByRole('button', { name: '탈퇴하기' }).hasAttribute('disabled')).toBe(false)
  })

  it('비밀번호 변경 성공 후 입력을 비우고 완료를 안내한다', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    render(<MypageEntry />)
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.click(screen.getByRole('button', { name: '계정 기본 정보' }))
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 변경' }))
    fireEvent.change(screen.getByLabelText('현재 비밀번호'), { target: { value: 'oldpass123' } })
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'newpass123!' } })
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), {
      target: { value: 'newpass123!' },
    })
    fireEvent.submit(screen.getByRole('heading', { name: '비밀번호 변경' }).closest('form')!)
    expect(await screen.findByText('비밀번호를 변경했어요.')).toBeTruthy()
    expect(screen.queryByLabelText('현재 비밀번호')).toBeNull()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/users/password')
  })
})
