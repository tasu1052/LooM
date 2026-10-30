import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
const body = (index: number) => JSON.parse(String(fetchMock.mock.calls[index][1]?.body))

function renderEntry() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <RecommendEntry />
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

describe('단계별 추천', () => {
  it('조건 → 상의 → 하의 → 선택 단계 건너뛰기 → 세트 담기', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠'), item(9, '품절 티', false)]))
      .mockResolvedValueOnce(recommendation([item(2, '슬랙스')]))
      .mockResolvedValueOnce(recommendation([item(3, '자켓')]))
      .mockResolvedValueOnce(recommendation([]))
      .mockResolvedValueOnce(recommendation([item(5, '캡')]))
      .mockResolvedValueOnce(Response.json({ data: { closetOutfitId: 3 } }, { status: 201 }))
    renderEntry()

    fireEvent.click(screen.getByRole('button', { name: '출근' }))
    fireEvent.click(screen.getByRole('button', { name: '여름' }))
    fireEvent.change(screen.getByLabelText('예산'), { target: { value: '50000' } })
    fireEvent.click(screen.getByRole('button', { name: '추천 시작' }))

    expect(
      (await screen.findByRole('button', { name: '품절 티 선택' })).hasAttribute('disabled'),
    ).toBe(true)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recommendations')
    expect(body(0)).toEqual({ category: 'TOP', situation: 'WORK', season: 'SUMMER', budget: 50000 })
    fireEvent.click(screen.getByRole('button', { name: '셔츠 선택' }))

    await screen.findByRole('button', { name: '슬랙스 선택' })
    expect(body(1)).toEqual({
      category: 'BOTTOM',
      situation: 'WORK',
      season: 'SUMMER',
      budget: 50000,
      selectedItems: [1],
    })
    fireEvent.click(screen.getByRole('button', { name: '슬랙스 선택' }))

    // 아우터 · 신발 · 모자는 후보를 받되 건너뛰기 (#45). 후보 0개여도 건너뛸 수 있다
    for (const label of ['아우터', '신발', '모자']) {
      await screen.findByRole('heading', { name: new RegExp(label + '을 골라주세요') })
      fireEvent.click(screen.getByRole('button', { name: '건너뛰기' }))
    }
    expect(await screen.findByRole('heading', { name: '오늘의 세트' })).toBeTruthy()
    expect(screen.getByText('셔츠')).toBeTruthy()
    expect(screen.getByText('슬랙스')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '옷장에 담기' }))
    expect(await screen.findByText('세트와 구성 단품을 옷장에 담았어요')).toBeTruthy()
    expect(body(2).category).toBe('OUTER')
    expect(body(4)).toMatchObject({ category: 'HAT', selectedItems: [1, 2] })
    expect(fetchMock.mock.calls[5][0]).toBe('/api/closet/outfits')
    expect(body(5)).toEqual({ clothesIds: { top: 1, bottom: 2 } })
  })

  it('피드백은 한 번만 보내고 잠근다, 담기는 409 도 담김으로 표시', async () => {
    fetchMock
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'ALREADY_SAVED', message: '이미' } }, { status: 409 }),
      )
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '추천 시작' }))
    await screen.findByRole('button', { name: '셔츠 선택' })

    fireEvent.click(screen.getByRole('button', { name: '좋아요' }))
    expect(screen.getByRole('button', { name: '좋아요' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: '별로예요' }).hasAttribute('disabled')).toBe(true)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/clothes/1/like')

    fireEvent.click(screen.getByRole('button', { name: '담기' }))
    expect(await screen.findByRole('button', { name: '담김' })).toBeTruthy()
    expect(fetchMock.mock.calls[2][0]).toBe('/api/closet/clothes')
    expect(body(2)).toEqual({ clothesId: 1 })
  })

  it('503 이면 안내 후 다시 시도할 수 있다', async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'AI_SERVICE_UNAVAILABLE', message: 'x' } }, { status: 503 }),
      )
      .mockResolvedValueOnce(recommendation([item(1, '셔츠')]))
    renderEntry()
    fireEvent.click(screen.getByRole('button', { name: '추천 시작' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByRole('button', { name: '셔츠 선택' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
