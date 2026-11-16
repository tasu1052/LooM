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
  it('담긴 단벌과 세트를 다시 누르면 코디에서 제거한다', async () => {
    stubApi((url) => {
      if (url === '/api/closet?type=SINGLE&size=12')
        return page([single(12, '셔츠'), single(13, '바지', 'BOTTOM')])
      if (url === '/api/closet?type=SET&size=12')
        return page([set(7, { top: clothes(112, '셔츠') })])
      return undefined
    })
    renderEntry()
    const panel = within(screen.getByRole('complementary', { name: '내 코디 엮기' }))
    const shirt = await screen.findByRole('button', { name: '셔츠 코디에 담기' })
    fireEvent.click(shirt)
    fireEvent.click(screen.getByRole('button', { name: '바지 코디에 담기' }))
    fireEvent.click(shirt)
    expect(panel.queryByText('셔츠')).toBeNull()
    expect(panel.getByText('바지')).toBeTruthy()
    expect(shirt.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByRole('tab', { name: '세트' }))
    const outfit = await screen.findByRole('button', { name: '세트 7 코디에 담기' })
    fireEvent.click(outfit)
    fireEvent.click(outfit)
    expect(panel.queryByText('셔츠')).toBeNull()
    expect(outfit.getAttribute('aria-pressed')).toBe('false')
  })

  it('전체 삭제는 필터와 페이지에 관계없이 탭의 항목을 삭제하고 실패를 알린다', async () => {
    stubApi((url, init) => {
      if (url === '/api/closet?type=SINGLE&size=12') return page([single(1, '셔츠')], 0, 2)
      if (url === '/api/closet?type=SINGLE&page=1&size=12')
        return page([single(2, '바지', 'BOTTOM')], 1, 2)
      if (url === '/api/closet?type=SINGLE&category=TOP&size=12') return page([single(1, '셔츠')])
      if (url === '/api/closet/clothes/1' && init?.method === 'DELETE')
        return new Response(null, { status: 204 })
      if (url === '/api/closet/clothes/2' && init?.method === 'DELETE')
        return new Response(null, { status: 500 })
      return undefined
    })
    renderEntry()
    await screen.findByText('셔츠')
    fireEvent.click(screen.getByRole('button', { name: '상의' }))
    await screen.findByText('셔츠')
    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    fireEvent.click(screen.getByRole('button', { name: '전체 삭제' }))
    expect(screen.getByText(/카테고리와 관계없이 모든 페이지/)).toBeTruthy()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '전체 삭제' }))
    await screen.findByText('1개 항목을 삭제하지 못했어요.')
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')).toHaveLength(2)
    expect(closetCalls()).toContain('/api/closet?type=SINGLE&page=1&size=12')
  })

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
    await screen.findByRole('button', { name: '세트 7 코디에 담기' })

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

  it('단벌 삭제 — 편집을 켜야 × 가 보이고, 확인 다이얼로그를 거쳐 목록에서 뺀다', async () => {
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

    await screen.findByRole('button', { name: '셔츠 코디에 담기' })
    // 평소엔 삭제 × 가 없다
    expect(screen.queryByRole('button', { name: '셔츠 삭제' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    // 편집 중엔 카드를 눌러도 담기지 않는다
    fireEvent.click(screen.getByRole('button', { name: '셔츠 코디에 담기' }))
    expect(
      screen.getByRole('button', { name: '셔츠 코디에 담기' }).getAttribute('aria-pressed'),
    ).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '셔츠 삭제' }))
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
    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    fireEvent.click(screen.getByRole('button', { name: '세트 7 삭제' }))
    expect(screen.getByText('구성 단벌은 옷장에 남아요.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))

    await screen.findByText('옷장에서 삭제했어요')
    await screen.findByText(/담은 세트가 없어요/)
    expect(screen.queryByText('상의 · 셔츠')).toBeNull()
  })

  it('담아둔 단벌 · 세트를 삭제하면 내 코디 엮기에서도 빠진다 (S15P31A104-179)', async () => {
    const gone = new Set<string>()
    stubApi((url, init) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12')
        return page(
          [single(12, '셔츠'), single(13, '바지', 'BOTTOM')].filter(
            (i) => !gone.has(`S${i.closetEntryId}`),
          ),
        )
      if (url === '/api/closet?type=SET&size=12')
        return page(
          [set(7, { top: clothes(112, '셔츠') })].filter((i) => !gone.has(`T${i.closetEntryId}`)),
        )
      if (init?.method === 'DELETE') {
        gone.add(`${url.includes('/clothes/') ? 'S' : 'T'}${url.split('/').pop()}`)
        return new Response(null, { status: 204 })
      }
      return undefined
    })
    renderEntry()
    const panel = within(screen.getByRole('complementary', { name: '내 코디 엮기' }))
    fireEvent.click(await screen.findByRole('button', { name: '셔츠 코디에 담기' }))
    fireEvent.click(screen.getByRole('button', { name: '바지 코디에 담기' }))
    expect(panel.getByText('셔츠')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    fireEvent.click(screen.getByRole('button', { name: '셔츠 삭제' }))
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))
    await screen.findByText('옷장에서 삭제했어요')
    // 지운 단벌만 빠지고 나머지는 남는다
    expect(panel.queryByText('셔츠')).toBeNull()
    expect(panel.getByText('바지')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '완료' }))
    fireEvent.click(screen.getByRole('tab', { name: '세트' }))
    fireEvent.click(await screen.findByRole('button', { name: '세트 7 코디에 담기' }))
    expect(panel.getByText('셔츠')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    fireEvent.click(screen.getByRole('button', { name: '세트 7 삭제' }))
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))
    await screen.findByText('옷장에서 삭제했어요')
    expect(panel.queryByText('셔츠')).toBeNull()
    expect(panel.getByText('옷장에서 옷을 눌러 담아주세요')).toBeTruthy()
  })

  it('패널과 무관한 단벌을 지워도 담아둔 세트의 유래(IN OUTFIT)는 남는다', async () => {
    stubApi((url, init) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12') return page([single(13, '바지', 'BOTTOM')])
      if (url === '/api/closet?type=SET&size=12')
        return page([set(7, { top: clothes(112, '셔츠') })])
      if (init?.method === 'DELETE') return new Response(null, { status: 204 })
      return undefined
    })
    renderEntry()
    fireEvent.click(await screen.findByRole('tab', { name: '세트' }))
    fireEvent.click(await screen.findByRole('button', { name: '세트 7 코디에 담기' }))
    fireEvent.click(screen.getByRole('tab', { name: '단벌' }))
    await screen.findByRole('button', { name: '바지 코디에 담기' })
    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    fireEvent.click(screen.getByRole('button', { name: '바지 삭제' }))
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))
    await screen.findByText('옷장에서 삭제했어요')
    fireEvent.click(screen.getByRole('button', { name: '완료' }))
    fireEvent.click(screen.getByRole('tab', { name: '세트' }))
    const outfit = await screen.findByRole('button', { name: '세트 7 코디에 담기' })
    expect(outfit.getAttribute('aria-pressed')).toBe('true')
  })

  it('전체 삭제에서 실패한 항목은 내 코디 엮기에 남는다', async () => {
    stubApi((url, init) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12')
        return page([single(12, '셔츠'), single(13, '바지', 'BOTTOM')])
      if (url === '/api/closet/clothes/12' && init?.method === 'DELETE')
        return new Response(null, { status: 204 })
      if (url === '/api/closet/clothes/13' && init?.method === 'DELETE')
        return new Response(null, { status: 500 })
      return undefined
    })
    renderEntry()
    const panel = within(screen.getByRole('complementary', { name: '내 코디 엮기' }))
    fireEvent.click(await screen.findByRole('button', { name: '셔츠 코디에 담기' }))
    fireEvent.click(screen.getByRole('button', { name: '바지 코디에 담기' }))
    fireEvent.click(screen.getByRole('button', { name: '편집' }))
    fireEvent.click(screen.getByRole('button', { name: '전체 삭제' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '전체 삭제' }))
    await screen.findByText('1개 항목을 삭제하지 못했어요.')
    expect(panel.queryByText('셔츠')).toBeNull()
    expect(panel.getByText('바지')).toBeTruthy()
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

  it('단벌을 고르면 내 코디 엮기 슬롯에 담기고, 저장하면 코디를 만든다 (OUTFIT-01 슬롯 조합)', async () => {
    stubApi((url, init) => {
      if (url === '/api/outfits' && init?.method === 'POST')
        return Response.json({ data: { outfitId: 5 } }, { status: 201 })
      if (url === '/api/closet?type=SINGLE&size=12')
        return page([single(12, '셔츠'), single(13, '슬랙스', 'BOTTOM')])
      return undefined
    })
    renderEntry()
    const panel = within(screen.getByRole('complementary', { name: '내 코디 엮기' }))
    await screen.findByText('셔츠')

    expect(panel.getByRole('button', { name: '내 코디에 저장' }).hasAttribute('disabled')).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('button', { name: '셔츠 코디에 담기' }))
    // 상의 · 하의 중 하나만 있어도 저장할 수 있다
    expect(panel.getByRole('button', { name: '내 코디에 저장' }).hasAttribute('disabled')).toBe(
      false,
    )
    fireEvent.click(screen.getByRole('button', { name: '슬랙스 코디에 담기' }))
    // 담긴 카드는 표시되고, 패널 슬롯에 이름이 보인다
    expect(
      screen.getByRole('button', { name: '셔츠 코디에 담기' }).getAttribute('aria-pressed'),
    ).toBe('true')
    expect(panel.getByText('셔츠')).toBeTruthy()
    expect(panel.getByText('슬랙스')).toBeTruthy()
    expect(panel.getByText('옷장에서 옷을 눌러 담아주세요')).toBeTruthy()

    fireEvent.click(panel.getByRole('button', { name: '내 코디에 저장' }))
    await screen.findByText('내 코디에 저장했어요')

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]?.body))).toEqual({ clothesList: { top: 112, bottom: 113 } })
    // 저장하면 조합을 비운다
    expect(panel.queryByText('셔츠')).toBeNull()
    expect(panel.getByText('옷장에서 옷을 눌러 담아주세요')).toBeTruthy()
  })

  it('담는 순서와 상관없이 패널에는 상의 · 하의 · 아우터 순으로 쌓인다', async () => {
    stubApi((url) => {
      if (url === '/api/closet?type=SINGLE&size=12')
        return page([
          single(12, '셔츠'),
          single(13, '슬랙스', 'BOTTOM'),
          single(14, '코트', 'OUTER'),
        ])
      return undefined
    })
    renderEntry()
    const panel = within(screen.getByRole('complementary', { name: '내 코디 엮기' }))
    fireEvent.click(await screen.findByRole('button', { name: '코트 코디에 담기' }))
    fireEvent.click(screen.getByRole('button', { name: '슬랙스 코디에 담기' }))
    fireEvent.click(screen.getByRole('button', { name: '셔츠 코디에 담기' }))

    const names = panel.getAllByText(/^(셔츠|슬랙스|코트)$/).map((el) => el.textContent)
    expect(names).toEqual(['셔츠', '슬랙스', '코트'])
    // 세 칸이 다 차면 더 담기 칸은 사라진다
    expect(panel.queryByText('옷장에서 옷을 눌러 담아주세요')).toBeNull()
  })

  it('아우터 한 벌만으로도 코디를 저장한다 (#100). 실시간 착장 진입은 내 코디 탭에만 있다', async () => {
    stubApi((url, init) => {
      if (url === '/api/outfits' && init?.method === 'POST')
        return Response.json({ data: { outfitId: 8 } }, { status: 201 })
      if (url === '/api/closet?type=SINGLE&size=12') return page([single(12, '재킷', 'OUTER')])
      return undefined
    })
    renderEntry()
    fireEvent.click(await screen.findByRole('button', { name: '재킷 코디에 담기' }))
    expect(screen.queryByRole('button', { name: '바로 입어보기' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '내 코디에 저장' }))
    await screen.findByText('내 코디에 저장했어요')
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]?.body))).toEqual({ clothesList: { outer: 112 } })
  })

  it('세트를 담은 동안은 슬롯 빼기가 없고 단벌 클릭도 무시한다 (S15P31A104-181)', async () => {
    stubApi((url) => {
      if (url.startsWith('/api/outfits')) return page([])
      if (url === '/api/closet?type=SINGLE&size=12') return page([single(13, '바지', 'BOTTOM')])
      if (url === '/api/closet?type=SET&size=12')
        return page([set(7, { top: clothes(112, '셔츠') })])
      return undefined
    })
    renderEntry()
    const panel = within(screen.getByRole('complementary', { name: '내 코디 엮기' }))
    fireEvent.click(await screen.findByRole('tab', { name: '세트' }))
    fireEvent.click(await screen.findByRole('button', { name: '세트 7 코디에 담기' }))
    expect(panel.getByText('셔츠')).toBeTruthy()
    expect(panel.queryByRole('button', { name: /제거$/ })).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: '단벌' }))
    fireEvent.click(await screen.findByRole('button', { name: '바지 코디에 담기' }))
    expect(panel.queryByText('바지')).toBeNull()
    expect(panel.getByText('셔츠')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: '세트' }))
    fireEvent.click(await screen.findByRole('button', { name: '세트 7 코디에 담기' }))
    expect(panel.queryByText('셔츠')).toBeNull()
  })

  it('세트를 그대로 담아 저장하면 유래(closetOutfitId)로 생성한다 (#76)', async () => {
    stubApi((url, init) => {
      if (url === '/api/outfits' && init?.method === 'POST')
        return Response.json({ data: { outfitId: 6 } }, { status: 201 })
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
    fireEvent.click(screen.getByRole('button', { name: '내 코디에 저장' }))
    await screen.findByText('내 코디에 저장했어요')

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]?.body))).toEqual({ closetOutfitId: 7 })
  })
})
