import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import MypagePreviewPage from './MypagePreviewPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('개발 미리보기는 네트워크 요청 없이 프로필 수정 흐름을 보여준다', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  render(
    <MemoryRouter>
      <MypagePreviewPage />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: '민우님' })
  fireEvent.change(screen.getByLabelText('닉네임'), { target: { value: '새 이름' } })
  fireEvent.click(screen.getByRole('button', { name: '프로필 저장' }))
  expect(await screen.findByRole('heading', { name: '새 이름님' })).toBeTruthy()
  expect(fetchMock).not.toHaveBeenCalled()
})
