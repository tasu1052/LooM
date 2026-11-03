import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { ToastProvider } from '../../../shared/ui/Toast'
import { OutfitBuilder } from './OutfitBuilder'
import { OutfitDetail } from './OutfitDetail'
import { OutfitList } from './OutfitList'

const fetchMock = vi.fn<typeof fetch>()
const clothes = (clothesId: number, name: string, category: string, available = true) => ({
  clothesId,
  name,
  price: '29000.00',
  imageUrl: null,
  purchaseUrl: null,
  category,
  available,
})
const page = (items: unknown[]) =>
  Response.json({ data: { items, page: 0, size: 100, totalElements: items.length, totalPages: 1 } })
const outfit = (outfitId: number, closetOutfitId: number | null = null) => ({
  outfitId,
  closetOutfitId,
  createdAt: '2026-10-30T00:00:00Z',
  clothesList: { top: clothes(1, '셔츠', 'TOP'), bottom: clothes(2, '슬랙스', 'BOTTOM', false) },
})
const url = (i: number) => String(fetchMock.mock.calls[i][0])
const body = (i: number) => JSON.parse(String(fetchMock.mock.calls[i][1]?.body))

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <Routes>
          <Route path="/outfits" element={<OutfitList />} />
          <Route path="/outfits/new" element={<OutfitBuilder />} />
          <Route path="/outfits/:id" element={<h1>상세 도착</h1>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  )
}

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다
beforeAll(() => {
  const proto = HTMLDialogElement.prototype
  if (!proto.showModal) {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  }
})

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

describe('코디 만들기', () => {
  it('슬롯별 옷장 단벌을 골라 저장하면 상세로 간다', async () => {
    fetchMock
      .mockResolvedValueOnce(
        page([
          { type: 'SINGLE', closetEntryId: 11, createdAt: '', clothes: clothes(1, '셔츠', 'TOP') },
          {
            type: 'SINGLE',
            closetEntryId: 12,
            createdAt: '',
            clothes: clothes(9, '품절', 'TOP', false),
          },
        ]),
      )
      .mockResolvedValueOnce(
        page([
          {
            type: 'SINGLE',
            closetEntryId: 13,
            createdAt: '',
            clothes: clothes(2, '슬랙스', 'BOTTOM'),
          },
        ]),
      )
      .mockResolvedValueOnce(Response.json({ data: { outfitId: 5 } }, { status: 201 }))
    renderAt('/outfits/new')

    const save = screen.getByRole('button', { name: '코디 저장' })
    expect(save.hasAttribute('disabled')).toBe(true)
    expect(url(0)).toBe('/api/closet?type=SINGLE&category=TOP&page=0&size=100')
    expect(
      (await screen.findByRole('button', { name: '품절 상의로 선택' })).hasAttribute('disabled'),
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '셔츠 상의로 선택' }))
    fireEvent.click(screen.getByRole('button', { name: '하의 *' }))
    fireEvent.click(await screen.findByRole('button', { name: '슬랙스 하의로 선택' }))
    expect(url(1)).toContain('category=BOTTOM')
    expect(save.hasAttribute('disabled')).toBe(false)

    fireEvent.click(save)
    expect(await screen.findByRole('heading', { name: '상세 도착' })).toBeTruthy()
    expect(url(2)).toBe('/api/outfits')
    expect(body(2)).toEqual({ clothesList: { top: 1, bottom: 2 } })
  })

  it('세트 그대로 만들면 closetOutfitId 만 보낸다', async () => {
    fetchMock
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(
        page([
          { type: 'SET', closetEntryId: 7, createdAt: '', clothesList: outfit(0).clothesList },
        ]),
      )
      .mockResolvedValueOnce(Response.json({ data: { outfitId: 6 } }, { status: 201 }))
    renderAt('/outfits/new')
    fireEvent.click(screen.getByRole('tab', { name: '세트 그대로' }))
    fireEvent.click(await screen.findByRole('button', { name: '세트 7로 코디 만들기' }))
    expect(await screen.findByRole('heading', { name: '상세 도착' })).toBeTruthy()
    expect(url(1)).toBe('/api/closet?type=SET&page=0&size=100')
    expect(body(2)).toEqual({ closetOutfitId: 7 })
  })
})

describe('코디 목록 · 상세', () => {
  it('목록은 코디 카드를 보여주고 상세 링크를 건다', async () => {
    fetchMock.mockResolvedValueOnce(page([outfit(5, 7)]))
    renderAt('/outfits')
    expect(await screen.findByRole('link', { name: '코디 5 상세' })).toBeTruthy()
    expect(screen.getByText('셔츠')).toBeTruthy()
    expect(screen.getByText('판매 종료')).toBeTruthy()
    expect(url(0)).toBe('/api/outfits?page=0&size=100')
  })

  it('상세에서 삭제를 확인하면 OUTFIT-05 를 부르고 목록으로 간다', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: outfit(5) }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(page([]))
    render(
      <MemoryRouter initialEntries={['/outfits/5']}>
        <ToastProvider>
          <Routes>
            <Route path="/outfits/:id" element={<OutfitDetail outfitId={5} />} />
            <Route path="/outfits" element={<OutfitList />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    )
    const tryOn = await screen.findByRole('link', { name: '입어보기' })
    expect(tryOn.getAttribute('href')).toBe('/try-on?outfitId=5')
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))
    fireEvent.click(screen.getByRole('button', { name: '지우기' }))
    expect(await screen.findByText('아직 코디가 없어요. 첫 코디를 만들어보세요.')).toBeTruthy()
    expect(url(1)).toBe('/api/outfits/5')
    expect(fetchMock.mock.calls[1][1]?.method).toBe('DELETE')
  })
})
