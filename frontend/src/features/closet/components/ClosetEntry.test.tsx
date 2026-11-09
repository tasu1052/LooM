import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { ToastProvider } from '../../../shared/ui/Toast'
import type { ClothesSummary, Slot } from '../types'
import { ClosetEntry } from './ClosetEntry'

const fetchMock = vi.fn<typeof fetch>()

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다 (shared/ui/overlay.test 와 동일)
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

function clothes(
  clothesId: number,
  name: string,
  category = 'TOP',
  available = true,
): ClothesSummary {
  return {
    clothesId,
    name: available ? name : null,
    price: available ? '29000.00' : null,
    imageUrl: null,
    purchaseUrl: available ? 'https://shop.test/' + clothesId : null,
    category: available ? category : null,
    available,
  }
}
const single = (closetEntryId: number, name: string, category = 'TOP', available = true) => ({
  type: 'SINGLE',
  closetEntryId,
  createdAt: '2026-11-01T00:00:00Z',
  clothes: clothes(100 + closetEntryId, name, category, available),
})
const set = (closetEntryId: number, clothesList: Partial<Record<Slot, ClothesSummary>>) => ({
  type: 'SET',
  closetEntryId,
  createdAt: '2026-11-01T00:00:00Z',
  clothesList,
})
const page = (items: unknown[], pageNumber = 0, totalPages = 1) =>
  Response.json({
    data: { items, page: pageNumber, size: 12, totalElements: items.length, totalPages },
  })

/** URL 로 응답을 고른다 — 옷장 목록과 내 코디 목록이 함께 뜨는 화면이라 호출 순서에 기대지 않는다 */
function stubApi(route: (url: string, init?: RequestInit) => Response | undefined) {
  fetchMock.mockImplementation((input, init) => {
    const response = route(String(input), init)
    if (!response) throw new Error(`unexpected fetch: ${String(input)}`)
    return Promise.resolve(response)
  })
}
const closetCalls = () =>
  fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith('/api/closet?'))

function renderEntry() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <ClosetEntry />
      </ToastProvider>
    </MemoryRouter>,
  )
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

describe('나의 옷장', () => {
  it('단벌 목록을 기본으로 불러오고 탭 · 카테고리 칩 전환마다 다시 조회한다', async () => {
    stubApi((url) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12') return page([single(12, '셔츠')])
      if (url === '/api/closet?type=SET&size=12')
        return page([set(7, { top: clothes(101, '셔츠') })])
      if (url === '/api/closet?type=SINGLE&category=TOP&size=12') return page([])
      if (url === '/api/closet?type=SINGLE&category=OUTER&size=12')
        return page([single(31, '울 재킷', 'OUTER')])
      return undefined
    })
    renderEntry()

    await screen.findByText('셔츠')
    // 전체 탭은 제거됐다 (S15P31A104-136)
    expect(screen.queryByRole('tab', { name: '전체' })).toBeNull()
    expect(closetCalls()).toEqual(['/api/closet?type=SINGLE&size=12'])

    fireEvent.click(screen.getByRole('tab', { name: '세트' }))
    await screen.findByRole('button', { name: '세트 7 삭제' })

    fireEvent.click(screen.getByRole('tab', { name: '단벌' }))
    await screen.findByRole('group', { name: '카테고리 필터' })
    fireEvent.click(screen.getByRole('button', { name: '상의' }))
    await screen.findByText(/옷장이 비어 있어요/)
    fireEvent.click(screen.getByRole('button', { name: '아우터' }))
    await screen.findByText('울 재킷')
    expect(closetCalls()).toEqual([
      '/api/closet?type=SINGLE&size=12',
      '/api/closet?type=SET&size=12',
      '/api/closet?type=SINGLE&size=12',
      '/api/closet?type=SINGLE&category=TOP&size=12',
      '/api/closet?type=SINGLE&category=OUTER&size=12',
    ])
  })

  it('단벌 삭제 — 확인 다이얼로그를 거쳐 목록에서 뺀다', async () => {
    let deleted = false
    stubApi((url, init) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12')
        return page(deleted ? [] : [single(12, '셔츠')])
      if (url === '/api/closet/clothes/12' && init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      return undefined
    })
    renderEntry()

    fireEvent.click(await screen.findByRole('button', { name: '셔츠 삭제' }))
    expect(screen.getByText('단벌을 삭제할까요?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))

    await screen.findByText('옷장에서 삭제했어요')
    // 삭제 후 현재 페이지를 다시 조회한다
    await screen.findByText(/옷장이 비어 있어요/)
    expect(screen.queryByText('셔츠')).toBeNull()
  })

  it('세트 — 삭제된 구성 단벌은 판매 종료로 보이고, 삭제 확인은 단벌이 남는다고 알려준다', async () => {
    let deleted = false
    stubApi((url, init) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12') return page([])
      if (url === '/api/closet?type=SET&size=12')
        return page(
          deleted
            ? []
            : [
                set(7, {
                  top: clothes(101, '셔츠'),
                  bottom: clothes(203, '슬랙스', 'BOTTOM', false),
                }),
              ],
        )
      if (url === '/api/closet/outfits/7' && init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      return undefined
    })
    renderEntry()
    fireEvent.click(await screen.findByRole('tab', { name: '세트' }))

    await screen.findByText(/판매 종료/)
    fireEvent.click(screen.getByRole('button', { name: '세트 7 삭제' }))
    expect(screen.getByText('구성 단벌은 옷장에 남아요.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))

    await screen.findByText('옷장에서 삭제했어요')
    await screen.findByText(/담은 세트가 없어요/)
    expect(screen.queryByText('상의 · 셔츠')).toBeNull()
  })

  it('페이지네이션 — 다음 페이지로 가면 현재 페이지 것만 보여준다', async () => {
    stubApi((url) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12') return page([single(1, '셔츠')], 0, 2)
      if (url === '/api/closet?type=SINGLE&page=1&size=12')
        return page([single(2, '슬랙스', 'BOTTOM')], 1, 2)
      return undefined
    })
    renderEntry()

    await screen.findByText('셔츠')
    const pagination = within(screen.getByRole('navigation', { name: '옷장 페이지' }))
    expect(pagination.getByRole('button', { name: '이전' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(pagination.getByRole('button', { name: '다음' }))

    await screen.findByText('슬랙스')
    expect(screen.queryByText('셔츠')).toBeNull()
    expect(
      within(screen.getByRole('navigation', { name: '옷장 페이지' }))
        .getByRole('button', { name: '다음' })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  it('단벌을 골라 내 코디를 조합하고 생성한다 (OUTFIT-01 슬롯 조합)', async () => {
    let created = false
    stubApi((url, init) => {
      if (url === '/api/outfits' && init?.method === 'POST')
        return Response.json({ data: { outfitId: 5 } }, { status: 201 })
      if (url.startsWith('/api/outfits'))
        return page(
          created
            ? [
                {
                  outfitId: 5,
                  closetOutfitId: null,
                  createdAt: '2026-11-03T00:00:00Z',
                  clothesList: {
                    top: clothes(112, '셔츠'),
                    bottom: clothes(113, '슬랙스', 'BOTTOM'),
                  },
                },
              ]
            : [],
        )
      if (url === '/api/closet?type=SINGLE&size=12')
        return page([single(12, '셔츠'), single(13, '슬랙스', 'BOTTOM')])
      return undefined
    })
    renderEntry()
    const panel = within(await screen.findByRole('complementary', { name: '내 코디' }))

    expect(panel.getByRole('button', { name: '코디 생성하기' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '셔츠 코디에 담기' }))
    // 상의 · 하의 중 하나만 있어도 생성할 수 있다
    expect(panel.getByRole('button', { name: '코디 생성하기' }).hasAttribute('disabled')).toBe(
      false,
    )
    fireEvent.click(screen.getByRole('button', { name: '슬랙스 코디에 담기' }))
    expect(panel.getByText('상의')).toBeTruthy()
    expect(panel.getByText('하의')).toBeTruthy()

    created = true
    fireEvent.click(panel.getByRole('button', { name: '코디 생성하기' }))
    await screen.findByText('코디를 만들었어요')

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]?.body))).toEqual({ clothesList: { top: 112, bottom: 113 } })
    await panel.findByText('Outfit 5')
  })

  it('만든 코디를 확인 다이얼로그를 거쳐 삭제한다 (OUTFIT-05)', async () => {
    let deleted = false
    stubApi((url, init) => {
      if (url === '/api/outfits/5' && init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      if (url.startsWith('/api/outfits'))
        return page(
          deleted
            ? []
            : [
                {
                  outfitId: 5,
                  closetOutfitId: null,
                  createdAt: '2026-11-03T00:00:00Z',
                  clothesList: { top: clothes(112, '셔츠') },
                },
              ],
        )
      if (url === '/api/closet?type=SINGLE&size=12') return page([])
      return undefined
    })
    renderEntry()
    const panel = within(await screen.findByRole('complementary', { name: '내 코디' }))

    fireEvent.click(await panel.findByRole('button', { name: '코디 5 삭제' }))
    expect(screen.getByText('코디를 삭제할까요?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))

    await screen.findByText('코디를 삭제했어요')
    expect(panel.queryByText('Outfit 5')).toBeNull()
    await panel.findByText('아직 만든 코디가 없어요.')
  })

  it('세트를 그대로 담아 만들면 유래(closetOutfitId)로 생성한다 (#76)', async () => {
    stubApi((url, init) => {
      if (url === '/api/outfits' && init?.method === 'POST')
        return Response.json({ data: { outfitId: 6 } }, { status: 201 })
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12') return page([])
      if (url === '/api/closet?type=SET&size=12')
        return page([
          set(7, { top: clothes(101, '셔츠'), bottom: clothes(102, '슬랙스', 'BOTTOM') }),
        ])
      return undefined
    })
    renderEntry()
    fireEvent.click(await screen.findByRole('tab', { name: '세트' }))

    fireEvent.click(await screen.findByRole('button', { name: '세트 7 코디에 담기' }))
    fireEvent.click(screen.getByRole('button', { name: '코디 생성하기' }))
    await screen.findByText('코디를 만들었어요')

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]?.body))).toEqual({ closetOutfitId: 7 })
  })
})
