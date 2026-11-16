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
  purchaseUrl: available ? `https://shop.test/${clothesId}` : null,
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
  it('목록은 번호 없이 구성 옷 이름을 제목으로, 추천 세트 · 직접 조합을 구분해 보여준다', async () => {
    fetchMock.mockResolvedValueOnce(page([outfit(5, 7), outfit(4)]))
    renderAt('/outfits')
    const rows = await screen.findAllByRole('link', { name: '셔츠 · 판매 종료 상세' })
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/outfits/5', '/outfits/4'])
    expect(screen.getByText('추천 세트')).toBeTruthy()
    expect(screen.getByText('직접 조합')).toBeTruthy()
    expect(screen.queryByText(/코디 0\d/)).toBeNull()
    expect(url(0)).toBe('/api/outfits?page=0&size=100')
  })

  it('목록의 × 는 확인 후 OUTFIT-05 로 지우고 카드를 뺀다', async () => {
    fetchMock
      .mockResolvedValueOnce(page([outfit(6), outfit(5)]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    renderAt('/outfits')
    const [first] = await screen.findAllByRole('button', { name: '셔츠 · 판매 종료 삭제' })
    fireEvent.click(first)
    fireEvent.click(screen.getByRole('button', { name: '지우기' }))
    expect(await screen.findByText('코디를 지웠어요')).toBeTruthy()
    expect(url(1)).toBe('/api/outfits/6')
    expect(fetchMock.mock.calls[1][1]?.method).toBe('DELETE')
    const left = screen.getAllByRole('link', { name: '셔츠 · 판매 종료 상세' })
    expect(left.map((row) => row.getAttribute('href'))).toEqual(['/outfits/5'])
  })

  it('상세의 [담기] 는 CLOSET-02 로 옷장에 넣고, 이미 있으면(409) 도 ✓ 담음 (S15P31A104-181)', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ data: outfit(5) }))
      .mockResolvedValueOnce(Response.json({ data: { closetClothesId: 9 } }, { status: 201 }))
    render(
      <MemoryRouter>
        <ToastProvider>
          <OutfitDetail outfitId={5} />
        </ToastProvider>
      </MemoryRouter>,
    )
    const add = await screen.findByRole('button', { name: '셔츠 옷장에 담기' })
    // 판매 종료 옷은 담기 없음
    expect(screen.queryByRole('button', { name: '슬랙스 옷장에 담기' })).toBeNull()
    fireEvent.click(add)
    expect(await screen.findByText('옷장에 담았어요')).toBeTruthy()
    expect(url(1)).toBe('/api/closet/clothes')
    expect(body(1)).toEqual({ clothesId: 1 })
    expect(add.textContent).toBe('✓ 담음')
    expect((add as HTMLButtonElement).disabled).toBe(true)
    cleanup()

    fetchMock
      .mockResolvedValueOnce(Response.json({ data: outfit(5) }))
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'ALREADY_SAVED', message: '이미' } }, { status: 409 }),
      )
    render(
      <MemoryRouter>
        <ToastProvider>
          <OutfitDetail outfitId={5} />
        </ToastProvider>
      </MemoryRouter>,
    )
    const again = await screen.findByRole('button', { name: '셔츠 옷장에 담기' })
    fireEvent.click(again)
    expect(await screen.findByText('이미 옷장에 있어요')).toBeTruthy()
    expect(again.textContent).toBe('✓ 담음')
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
    // 옷마다 가격 · 구매 링크, 합계는 판매 중인 옷만. 입어보기는 상세에 없다 (내 코디 탭의 실시간 착장 시작에서만)
    const buy = await screen.findByRole('link', { name: '셔츠 구매 (새 창)' })
    expect(buy.getAttribute('href')).toBe('https://shop.test/1')
    expect(screen.queryByRole('link', { name: '슬랙스 구매 (새 창)' })).toBeNull()
    expect(screen.getAllByText('29,000원')).toHaveLength(2)
    expect(screen.queryByRole('link', { name: '입어보기' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '코디 삭제' }))
    fireEvent.click(screen.getByRole('button', { name: '지우기' }))
    expect(
      await screen.findByText('아직 코디가 없어요. 옷장에서 옷을 담아 첫 코디를 만들어보세요.'),
    ).toBeTruthy()
    expect(url(1)).toBe('/api/outfits/5')
    expect(fetchMock.mock.calls[1][1]?.method).toBe('DELETE')
  })
})
