import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { ToastProvider } from '../../../shared/ui/Toast'
import { RecommendEntry } from './RecommendEntry'

const fetchMock = vi.fn<typeof fetch>()

function item(clothesId: number, name: string, available = true) {
  return {
    clothesId,
    name,
    price: '29000.00',
    imageUrl: null,
    purchaseUrl: 'https://shop.test/' + clothesId,
    available,
  }
}
const recommendation = (items: unknown[]) =>
  Response.json(
    { data: { recommendationId: 7, items, createdAt: '2026-10-30T00:00:00Z' } },
    { status: 201 },
  )
/** 카드를 고르고 오른쪽 패널의 [이 ○○로 다음/완성] 으로 확정한다 (Figma 06) */
async function choose(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: `${name} 선택` }))
  fireEvent.click(screen.getByRole('button', { name: /^이 .+로 (다음|완성) →$/ }))
}
const body = (index: number) => JSON.parse(String(fetchMock.mock.calls[index][1]?.body))

function renderEntry(withConditions = true, mode?: 'single' | 'steps') {
  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/recommend',
          state: withConditions
            ? { conditions: { situation: 'WORK', season: 'SUMMER', budget: 50000 }, mode }
            : null,
        },
      ]}
    >
      <ToastProvider>
        <RecommendEntry />
      </ToastProvider>
    </MemoryRouter>,
  )
}

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다 (단벌 상세 패널)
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

/** 단벌 카드의 [담기] 버튼들 (이름: "○○ 옷장에 담기") */
const saveButtons = () => screen.getAllByRole('button', { name: / 옷장에 담기$/ })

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

describe('단계별 추천', () => {
  it('추천 화면에 직접 진입하면 조건 없이 추천을 요청한다', async () => {
    fetchMock.mockResolvedValueOnce(recommendation([]))
    renderEntry(false)
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await screen.findByText('조건에 맞는 옷이 없어요. 조건을 바꿔 다시 시도해보세요.')
    expect(body(0)).toEqual({ category: 'TOP' })
  })

  it('추천 순서를 선택하고 아우터를 제외하면 실제 요청과 선택값 누적에 반영한다', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(2, '슬랙스')]))
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '하의 → 상의 → 아우터' }))
    fireEvent.click(screen.getByRole('button', { name: '아우터 제외' }))
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await choose('슬랙스')
    await choose('셔츠')
    await screen.findByRole('heading', { name: '오늘의 세트', level: 1 })
    expect(body(0)).toMatchObject({ category: 'BOTTOM', season: 'SUMMER' })
    expect(body(1)).toMatchObject({ category: 'TOP', selectedItems: [2] })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('키보드로 순서를 바꾸고 선택 단계를 복구할 수 있다', () => {
    renderEntry()
    fireEvent.keyDown(screen.getByRole('button', { name: '상의 순서 이동' }), { key: 'ArrowDown' })
    expect(screen.getByText('하의 → 상의 → 아우터', { selector: 'p' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '아우터 제외' }))
    expect(screen.getByText('하의 → 상의', { selector: 'p' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '아우터 복구' }))
    expect(screen.getByText('하의 → 상의 → 아우터', { selector: 'p' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '아우터 → 상의 → 하의' }))
    expect(screen.getByText('아우터 → 상의 → 하의', { selector: 'p' })).toBeTruthy()
  })

  it('아우터부터 선택하고 이전 단계로 돌아가면 앞선 선택만 요청에 전달한다', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(3, '자켓')]))
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
      .mockResolvedValueOnce(recommendation([item(3, '자켓')]))
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '아우터 → 상의 → 하의' }))
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await choose('자켓')
    await screen.findByRole('button', { name: '셔츠 선택' })
    expect(body(1)).toMatchObject({ category: 'TOP', selectedItems: [3] })
    fireEvent.click(screen.getByRole('button', { name: '이전' }))
    await choose('자켓')
    await screen.findByRole('button', { name: '셔츠 선택' })
    expect(body(2)).toMatchObject({ category: 'OUTER' })
    expect(body(2).selectedItems).toBeUndefined()
    expect(body(3)).toMatchObject({ category: 'TOP', selectedItems: [3] })
  })

  it('조건 → 상의 → 하의 → 선택 단계 건너뛰기 → 세트 담기', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠'), item(9, '품절 티', false)]))
      .mockResolvedValueOnce(recommendation([item(2, '슬랙스')]))
      .mockResolvedValueOnce(recommendation([item(3, '자켓')]))
      .mockResolvedValueOnce(Response.json({ data: { closetOutfitId: 3 } }, { status: 201 }))
    renderEntry()

    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))

    expect(
      (await screen.findByRole('button', { name: '품절 티 선택' })).hasAttribute('disabled'),
    ).toBe(true)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recommendations')
    expect(body(0)).toEqual({ category: 'TOP', situation: 'WORK', season: 'SUMMER', budget: 50000 })
    await choose('셔츠')

    await screen.findByRole('button', { name: '슬랙스 선택' })
    expect(body(1)).toEqual({
      category: 'BOTTOM',
      situation: 'WORK',
      season: 'SUMMER',
      budget: 50000,
      selectedItems: [1],
    })
    await choose('슬랙스')

    await screen.findByRole('heading', { name: /고른 하의에 어울리는 아우터/, level: 1 })
    fireEvent.click(screen.getByRole('button', { name: '건너뛰기' }))
    expect(await screen.findByRole('heading', { name: '오늘의 세트' })).toBeTruthy()
    expect(screen.getByText('셔츠')).toBeTruthy()
    expect(screen.getByText('슬랙스')).toBeTruthy()
    expect(screen.getByText(/2벌을 한 세트로 엮었어요 · 합계 58,000원/)).toBeTruthy()
    // 오른쪽: 추천 기준(고른 조건) · 구성 · 상황
    const woven = within(screen.getByRole('complementary', { name: '엮은 세트' }))
    expect(woven.getAllByText('출근')).toHaveLength(2)
    expect(woven.getByText('여름')).toBeTruthy()
    expect(woven.getByText('5만 원 미만')).toBeTruthy()
    expect(woven.getByText('2 pieces')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '옷장에 세트로 담기' }))
    expect(await screen.findByText('세트와 구성 단품을 옷장에 담았어요')).toBeTruthy()
    expect(body(2).category).toBe('OUTER')
    expect(body(2)).toMatchObject({ category: 'OUTER', selectedItems: [1, 2] })
    expect(fetchMock.mock.calls[3][0]).toBe('/api/closet/outfits')
    expect(body(3)).toEqual({ clothesIds: { top: 1, bottom: 2 } })
  })

  it('고른 옷이 오른쪽 엮는 중인 세트에 바로 보이고, 확정해야 다음 단계로 간다 (Figma 06)', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠'), item(4, '니트')]))
      .mockResolvedValueOnce(recommendation([item(2, '슬랙스')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    const panel = within(screen.getByRole('complementary', { name: '엮는 중인 세트' }))

    await screen.findByRole('button', { name: '셔츠 선택' })
    // 고르기 전에는 다음으로 갈 수 없다
    expect(panel.getByRole('button', { name: '상의를 골라주세요' }).hasAttribute('disabled')).toBe(
      true,
    )

    fireEvent.click(screen.getByRole('button', { name: '셔츠 선택' }))
    expect(screen.getByRole('button', { name: '셔츠 선택' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(panel.getByText('셔츠')).toBeTruthy()
    // 다른 카드를 고르면 바뀌고, × 로 비울 수 있다
    fireEvent.click(screen.getByRole('button', { name: '니트 선택' }))
    expect(panel.getByText('니트')).toBeTruthy()
    fireEvent.click(panel.getByRole('button', { name: /제거$/ }))
    expect(panel.queryByText('니트')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await choose('셔츠')
    await screen.findByRole('button', { name: '슬랙스 선택' })
    // 확정한 상의는 패널 위 칸에 남는다
    expect(
      within(screen.getByRole('complementary', { name: '엮는 중인 세트' })).getByText('셔츠'),
    ).toBeTruthy()
    expect(
      screen.getByRole('heading', { name: /고른 상의에 어울리는 하의/, level: 1 }),
    ).toBeTruthy()
  })

  it('옷장에 세트로 담으면 담기를 잠그고 아래에 [옷장으로 이동하기] 가 생긴다', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
      .mockResolvedValueOnce(recommendation([item(2, '슬랙스')]))
      .mockResolvedValueOnce(recommendation([]))
      .mockResolvedValueOnce(Response.json({ data: { closetOutfitId: 9 } }, { status: 201 }))
    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/recommend', state: { conditions: { situation: 'WORK' } } }]}
      >
        <ToastProvider>
          <Routes>
            <Route path="/recommend" element={<RecommendEntry />} />
            <Route path="/closet" element={<h1>옷장 화면</h1>} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await choose('셔츠')
    await choose('슬랙스')
    fireEvent.click(await screen.findByRole('button', { name: '건너뛰기' }))
    expect(screen.queryByRole('button', { name: '옷장으로 이동하기' })).toBeNull()
    expect(screen.queryByRole('button', { name: /내 코디/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '옷장에 세트로 담기' }))
    const goCloset = await screen.findByRole('button', { name: '옷장으로 이동하기' })
    // 담은 뒤에는 잠겨서 같은 세트를 다시 요청하지 않는다
    expect(screen.getByRole('button', { name: '옷장에 담았어요' }).hasAttribute('disabled')).toBe(
      true,
    )
    expect(fetchMock).toHaveBeenCalledTimes(4)
    fireEvent.click(goCloset)
    expect(await screen.findByRole('heading', { name: '옷장 화면' })).toBeTruthy()
  })

  it('이미 담은 세트(409)여도 [옷장으로 이동하기] 가 생긴다', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
      .mockResolvedValueOnce(recommendation([item(2, '슬랙스')]))
      .mockResolvedValueOnce(recommendation([]))
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'ALREADY_SAVED', message: '이미' } }, { status: 409 }),
      )
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await choose('셔츠')
    await choose('슬랙스')
    fireEvent.click(await screen.findByRole('button', { name: '건너뛰기' }))
    fireEvent.click(screen.getByRole('button', { name: '옷장에 세트로 담기' }))
    expect(await screen.findByText('이미 옷장에 있는 세트예요')).toBeTruthy()
    expect(screen.getByRole('button', { name: '옷장으로 이동하기' })).toBeTruthy()
  })

  it('단계별 카드는 고르기만 한다 — 피드백 · 담기 · 구매가 없다', async () => {
    fetchMock.mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    await screen.findByRole('button', { name: '셔츠 선택' })
    expect(screen.queryByRole('button', { name: '좋아요' })).toBeNull()
    expect(screen.queryByRole('button', { name: '별로예요' })).toBeNull()
    expect(screen.queryByRole('button', { name: '담기' })).toBeNull()
    expect(screen.queryByRole('link', { name: '구매' })).toBeNull()
  })

  it('단벌 추천 — 카드를 누르면 상세 패널, 피드백은 한 번만 보내고 잠그며 카드에 뱃지가 붙는다', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    renderEntry(true, 'single')
    // 카드에는 피드백 · 구매가 없다 — 상세 패널에서만
    fireEvent.click(await screen.findByRole('button', { name: '셔츠 자세히 보기' }))
    expect(screen.queryAllByRole('button', { name: '좋아요' })).toHaveLength(1)
    const panel = screen.getByRole('dialog', { name: '셔츠 상세' })
    expect(within(panel).getByRole('link', { name: '구매 ↗' }).getAttribute('href')).toBe(
      'https://shop.test/1',
    )

    fireEvent.click(within(panel).getByRole('button', { name: '좋아요' }))
    expect(within(panel).getByRole('button', { name: '좋아요' }).hasAttribute('disabled')).toBe(
      true,
    )
    expect(within(panel).getByRole('button', { name: '별로예요' }).hasAttribute('disabled')).toBe(
      true,
    )
    expect(fetchMock.mock.calls[1][0]).toBe('/api/clothes/1/like')

    fireEvent.click(within(panel).getByRole('button', { name: '닫기' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('좋아요')).toBeTruthy()
  })

  it('단벌 담기 — 다시 누르면 CLOSET-04 로 빼고, 이미 옷장에 있던 옷(409)은 옷장에서 빼도록 안내한다', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠'), item(2, '니트')]))
      .mockResolvedValueOnce(Response.json({ data: { closetClothesId: 55 } }, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'ALREADY_SAVED', message: '이미' } }, { status: 409 }),
      )
    renderEntry(true, 'single')

    fireEvent.click(await screen.findByRole('button', { name: '셔츠 옷장에 담기' }))
    const undo = await screen.findByRole('button', { name: '셔츠 담기 해제' })
    expect(undo.textContent).toBe('✓ 담음')
    expect(body(1)).toEqual({ clothesId: 1 })
    fireEvent.click(undo)
    expect(await screen.findByRole('button', { name: '셔츠 옷장에 담기' })).toBeTruthy()
    expect(fetchMock.mock.calls[2][0]).toBe('/api/closet/clothes/55')
    expect(fetchMock.mock.calls[2][1]?.method).toBe('DELETE')

    fireEvent.click(screen.getByRole('button', { name: '니트 옷장에 담기' }))
    fireEvent.click(await screen.findByRole('button', { name: '니트 담기 해제' }))
    expect(
      await screen.findByText('원래 옷장에 있던 옷이에요. 빼려면 옷장에서 지워주세요'),
    ).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('40개를 받아 8개씩 보여주고, 다른 추천 보기는 API 를 다시 부르지 않는다 (#96)', async () => {
    const forty = Array.from({ length: 40 }, (_, i) => item(i + 1, `옷${i + 1}`))
    fetchMock.mockResolvedValueOnce(recommendation(forty))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))

    await screen.findByRole('button', { name: '옷1 선택' })
    const shownNames = () =>
      screen
        .getAllByRole('button', { name: /^옷\d+ 선택$/ })
        .map((button) => button.getAttribute('aria-label') ?? button.textContent)
    expect(screen.getAllByRole('button', { name: /^옷\d+ 선택$/ })).toHaveLength(8)
    expect(screen.getByRole('button', { name: '옷8 선택' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '옷9 선택' })).toBeNull()
    // 받아 둔 후보 수는 사용자에게 보여주지 않는다
    expect(screen.queryByText(/40개/)).toBeNull()
    const firstScreen = shownNames()

    fireEvent.click(screen.getByRole('button', { name: '다른 추천 보기' }))
    expect(screen.getAllByRole('button', { name: /^옷\d+ 선택$/ })).toHaveLength(8)
    expect(shownNames().some((name) => firstScreen.includes(name))).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('후보가 8개 이하면 다른 추천 보기를 숨긴다', async () => {
    fetchMock.mockResolvedValueOnce(recommendation([item(1, '셔츠'), item(2, '니트')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))

    await screen.findByRole('button', { name: '셔츠 선택' })
    expect(screen.queryByRole('button', { name: '다른 추천 보기' })).toBeNull()
  })

  it('단벌 모드 — category=ALL 로 받아 점수순 8개씩 스크롤로 펼치고, 다른 추천 보기는 다시 받는다 (S15P31A104-157)', async () => {
    // 센티널이 화면에 들어오는 걸 흉내 낸다
    let intersect: () => void = () => {}
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          intersect = () => cb([{ isIntersecting: true }])
        }
        observe() {}
        disconnect() {}
      },
    )
    fetchMock.mockResolvedValueOnce(
      recommendation(Array.from({ length: 20 }, (_, i) => item(i + 1, `옷${i + 1}`))),
    )
    renderEntry(true, 'single')

    // 첫 요청 대기 = 로고 애니메이션 + 한 줄 (Pending 시안)
    expect(screen.getByText(/옷을 찾는 중$/)).toBeTruthy()
    expect(await screen.findByRole('heading', { name: /오늘의 단벌/ })).toBeTruthy()
    expect(body(0)).toEqual({
      category: 'ALL',
      situation: 'WORK',
      season: 'SUMMER',
      budget: 50000,
    })
    // 단벌은 다음 단계가 없다 — 카드 본문이 선택 버튼이 아니다
    expect(screen.queryByRole('button', { name: '옷1 선택' })).toBeNull()
    expect(saveButtons()).toHaveLength(8)
    expect(screen.queryByText('옷9')).toBeNull()
    // 카드가 그려진 뒤 센티널 effect 까지 흘려보낸다
    await act(async () => {})

    // 스크롤 끝: 점수순으로 8개 더, 다 펼치면 멈춘다
    act(intersect)
    expect(saveButtons()).toHaveLength(16)
    act(intersect)
    expect(saveButtons()).toHaveLength(20)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // 다른 추천 보기 = 재호출. 새 40개로 바꾸고 처음 8개부터
    fetchMock.mockResolvedValueOnce(
      recommendation(Array.from({ length: 9 }, (_, i) => item(100 + i, `새옷${i + 1}`))),
    )
    fireEvent.click(screen.getByRole('button', { name: '다른 추천 보기' }))
    expect(await screen.findByText('새옷1')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(body(1)).toEqual(body(0))
    expect(screen.queryByText('옷1')).toBeNull()
    expect(saveButtons()).toHaveLength(8)
    vi.unstubAllGlobals()
  })

  it('단벌 — 한 화면 이상 내려간 채로 위로 스크롤하면 [맨 위로] 가 보이고 누르면 맨 위로 간다 (S15P31A104-170)', async () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    fetchMock.mockResolvedValueOnce(recommendation([item(1, '옷1')]))
    renderEntry(true, 'single')
    await screen.findByText('옷1')
    expect(screen.queryByRole('button', { name: '맨 위로' })).toBeNull()

    // 내려가는 동안엔 숨는다 (모바일에서 [담기] 를 가리지 않게, REC-TC-04)
    Object.defineProperty(window, 'scrollY', { value: window.innerHeight * 2, configurable: true })
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(screen.queryByRole('button', { name: '맨 위로' })).toBeNull()

    // 한 화면 이상 내려간 채로 위로 올리면 보인다
    Object.defineProperty(window, 'scrollY', { value: window.innerHeight + 1, configurable: true })
    act(() => void window.dispatchEvent(new Event('scroll')))
    fireEvent.click(screen.getByRole('button', { name: '맨 위로' }))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })

    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(screen.queryByRole('button', { name: '맨 위로' })).toBeNull()
    vi.unstubAllGlobals()
  })

  it('단계별 모드엔 [맨 위로] 가 없다 (S15P31A104-170)', async () => {
    fetchMock.mockResolvedValueOnce(recommendation([item(1, '옷1')]))
    renderEntry(true, 'steps')
    fireEvent.click(await screen.findByRole('button', { name: '이 순서로 추천 시작 →' }))
    await screen.findByText('옷1')
    Object.defineProperty(window, 'scrollY', { value: window.innerHeight + 1, configurable: true })
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(screen.queryByRole('button', { name: '맨 위로' })).toBeNull()
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })

  it('단벌 — 끝이 보이는 채로 좋아요만 눌러도 카드가 늘지 않는다 (스크롤했을 때만 펼침)', async () => {
    // 실제 IntersectionObserver 처럼 observe() 순간 현재 교차 상태를 한 번 알려준다
    let visible = false
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        cb: (entries: { isIntersecting: boolean }[]) => void
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          this.cb = cb
        }
        observe() {
          this.cb([{ isIntersecting: visible }])
        }
        disconnect() {}
      },
    )
    fetchMock
      .mockResolvedValueOnce(
        recommendation(Array.from({ length: 20 }, (_, i) => item(i + 1, `옷${i + 1}`))),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    renderEntry(true, 'single')
    await screen.findByText('옷1')
    expect(saveButtons()).toHaveLength(8)

    // 목록 끝이 화면에 들어와 있는 상태에서 피드백만 보낸다 (리렌더)
    visible = true
    fireEvent.click(screen.getByRole('button', { name: '옷1 자세히 보기' }))
    fireEvent.click(screen.getByRole('button', { name: '좋아요' }))
    await act(async () => {})
    expect(saveButtons()).toHaveLength(8)
    vi.unstubAllGlobals()
  })

  it('단벌 다른 추천 보기가 실패하면 기존 카드를 남기고 다시 시도할 수 있다', async () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '옷1')]))
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(recommendation([item(2, '옷2')]))
    renderEntry(true, 'single')
    expect(await screen.findByText('옷1')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '다른 추천 보기' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('옷1')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByText('옷2')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    vi.unstubAllGlobals()
  })

  it('503 이면 안내 후 다시 시도할 수 있다', async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'AI_SERVICE_UNAVAILABLE', message: 'x' } }, { status: 503 }),
      )
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '이 순서로 추천 시작 →' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByRole('button', { name: '셔츠 선택' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
