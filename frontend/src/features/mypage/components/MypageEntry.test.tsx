import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { MypageEntry, type MypageServices } from './MypageEntry'
import type { UserProfile } from '../types'
import type { ComponentProps } from 'react'

const fetchMock = vi.fn<typeof fetch>()

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다
const dialogProto = HTMLDialogElement.prototype
dialogProto.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
dialogProto.close ??= function (this: HTMLDialogElement) {
  this.open = false
}

// 재진단 버튼이 useNavigate 를 쓰므로 라우터 안에서 렌더링한다
function renderEntry(props?: ComponentProps<typeof MypageEntry>) {
  return render(
    <MemoryRouter initialEntries={['/mypage']}>
      <Routes>
        <Route path="/mypage" element={<MypageEntry {...props} />} />
        <Route path="/mypage/personal-color" element={<p>재진단 화면</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

function withdrawServices(withdraw: () => Promise<void>): MypageServices {
  return {
    getProfile: async () => profile as unknown as UserProfile,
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
  styles: { CASUAL_BASIC: 0.6, MINIMAL_MODERN: 0.3, OTHER: 0.1 },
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
    renderEntry()
    expect(await screen.findByRole('heading', { name: '민우님' })).toBeTruthy()
    expect(screen.getByText('user@example.com')).toBeTruthy()
    expect(screen.getAllByText('캐주얼 베이직, 미니멀 모던').length).toBeGreaterThan(0)
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe(
      'Bearer test-token',
    )
  })

  it('조회 실패 후 다시 시도할 수 있다', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry()
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByRole('heading', { name: '민우님' })).toBeTruthy()
  })

  it('계정 정보는 접힘 없이 모두 보이고 키 · 몸무게 · 선호 핏은 프로필 폼으로 옮겨졌다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    expect(screen.getByText('성별')).toBeTruthy()
    // S15P31A104-156: USER-03 허용 키 확장 — 읽기 전용 행 대신 프로필 폼 입력
    expect(screen.queryByText('키 / 몸무게')).toBeNull()
    expect(screen.getByLabelText('키')).toBeTruthy()
    expect(screen.getByLabelText('몸무게')).toBeTruthy()
    expect(screen.getByLabelText('선호 핏')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '계정 기본 정보' })).toBeNull()
    expect(screen.queryByRole('button', { name: '프로필 수정' })).toBeNull()
  })

  it('키 · 몸무게 · 선호 핏을 바꾸면 변경된 값만 USER-03 으로 보낸다', async () => {
    const updated = {
      ...profile,
      information: { ...profile.information, heightCm: 172.5, personalFit: 'OVER' },
    }
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json({ data: updated }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.change(screen.getByLabelText('키'), { target: { value: '172.5' } })
    fireEvent.change(screen.getByLabelText('선호 핏'), { target: { value: 'OVER' } })
    fireEvent.click(screen.getByRole('button', { name: '프로필 저장' }))
    await waitFor(() => expect(screen.getByLabelText('키')).toHaveProperty('value', '172.5'))
    expect(screen.queryByText('프로필을 저장했어요.')).toBeNull()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/users')
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      heightCm: 172.5,
      personalFit: 'OVER',
    })
  })

  it('범위 밖 키는 보내지 않고 안내한다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.change(screen.getByLabelText('키'), { target: { value: '99' } })
    fireEvent.click(screen.getByRole('button', { name: '프로필 저장' }))
    expect((await screen.findByRole('alert')).textContent).toContain('100~250')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('키 · 몸무게가 둘 다 범위 밖이면 두 안내가 한 번에 나온다 (USER-TC-08)', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.change(screen.getByLabelText('키'), { target: { value: '99' } })
    fireEvent.change(screen.getByLabelText('몸무게'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: '프로필 저장' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('100~250')
    expect(alert.textContent).toContain('30~200')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('자주 입는 상황은 마이페이지에 보여주지 않는다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    expect(screen.queryByText('자주 입는 상황')).toBeNull()
    expect(screen.queryByText('출근')).toBeNull()
  })

  it('프로필 저장 시 변경된 항목만 전송하고 저장된 정보를 다시 조회한다', async () => {
    const updated = { ...profile, username: '새 이름' }
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockResolvedValueOnce(Response.json({ data: updated }))
      .mockResolvedValueOnce(Response.json({ data: updated }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.change(screen.getByLabelText('닉네임'), { target: { value: '새 이름' } })
    fireEvent.click(screen.getByRole('button', { name: '프로필 저장' }))
    expect(await screen.findByRole('heading', { name: '새 이름님' })).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/users')
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      username: '새 이름',
    })
    expect(fetchMock.mock.calls[2][0]).toBe('/api/users')
  })

  it('사진을 다시 고르면 스타일 저장 버튼이 lookIds 를 보내고, 3장 미만이면 보내지 않는다', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry({
      renderLookPicker: ({ onChange }) => (
        <>
          <button type="button" onClick={() => onChange([1, 2])}>
            두 장
          </button>
          <button type="button" onClick={() => onChange([1, 2, 3])}>
            세 장
          </button>
        </>
      ),
    })
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.click(screen.getByRole('button', { name: '사진 다시 고르기' }))

    fireEvent.click(screen.getByRole('button', { name: '두 장' }))
    fireEvent.click(screen.getByRole('button', { name: '스타일 저장' }))
    expect((await screen.findByRole('alert')).textContent).toContain('3장 이상')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: '세 장' }))
    fireEvent.click(screen.getByRole('button', { name: '스타일 저장' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(await screen.findByRole('heading', { name: '민우님' })).toBeTruthy()
    expect(screen.queryByText('프로필을 저장했어요.')).toBeNull()
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ lookIds: [1, 2, 3] })
  })

  it('취향이 없으면 미설정으로 보여주고 오류를 내지 않는다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { ...profile, styles: null } }))
    renderEntry()

    expect(await screen.findByRole('heading', { name: '민우님' })).toBeTruthy()
    expect(screen.getAllByText('미설정').length).toBeGreaterThan(0)
  })

  it('프로필 저장에 실패하면 입력을 유지하고 성공으로 표시하지 않는다', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: profile }))
      .mockRejectedValueOnce(new Error('network'))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    fireEvent.change(screen.getByLabelText('닉네임'), { target: { value: '새 이름' } })
    fireEvent.click(screen.getByRole('button', { name: '프로필 저장' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect((screen.getByLabelText('닉네임') as HTMLInputElement).value).toBe('새 이름')
    expect(screen.queryByText('프로필을 저장했어요.')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('퍼스널 컬러 재진단 버튼이 진단 화면으로 이동한다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: profile }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    const button = screen.getByRole('button', { name: '퍼스널 컬러 재진단' })
    expect(button.hasAttribute('disabled')).toBe(false)
    fireEvent.click(button)
    expect(await screen.findByText('재진단 화면')).toBeTruthy()
  })

  it('소셜 회원에게는 비밀번호 변경 메뉴를 보여주지 않는다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { ...profile, provider: 'KAKAO' } }))
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
    expect(screen.queryByRole('button', { name: '비밀번호 변경' })).toBeNull()
  })

  it('회원 탈퇴는 확인 팝업에서 확인해야 진행한다', async () => {
    const withdraw = vi.fn(async () => {})
    renderEntry({ services: withdrawServices(withdraw) })
    await screen.findByRole('heading', { name: '민우님' })

    fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }))
    expect(withdraw).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))

    expect(withdraw).toHaveBeenCalledTimes(1)
  })

  it('회원 탈퇴를 취소하면 호출하지 않고 팝업을 닫는다', async () => {
    const withdraw = vi.fn(async () => {})
    renderEntry({ services: withdrawServices(withdraw) })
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
    renderEntry({ services: withdrawServices(withdraw) })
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
    renderEntry()
    await screen.findByRole('heading', { name: '민우님' })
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
