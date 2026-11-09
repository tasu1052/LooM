import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { getClosetItems } from '../api'
import type { ClosetCategory, ClosetItem, ClosetType } from '../types'

export type ClosetFilter = { type: ClosetType; category: ClosetCategory | null }

/**
 * CLOSET-01 목록 상태. 탭 · 칩이 바뀌면 1페이지로, goToPage 로 페이지를 오간다.
 * 페이지 단위라 items 는 현재 페이지 것만 담는다
 */
export function useCloset() {
  const [filter, setFilter] = useState<ClosetFilter>({ type: 'SINGLE', category: null })
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  // null = 이 페이지를 아직 못 받음 (로딩 또는 오류)
  const [items, setItems] = useState<ClosetItem[] | null>(null)
  const [totalPages, setTotalPages] = useState(0)
  const [isFetching, setIsFetching] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let movedBack = false
    getClosetItems({ type: filter.type, category: filter.category, page }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setTotalPages(result.totalPages)
        // 삭제 등으로 이 페이지가 사라졌으면 마지막 페이지로 되돌아간다
        if (result.items.length === 0 && page > 0 && page >= result.totalPages) {
          movedBack = true
          setItems(null)
          setPage(Math.max(result.totalPages - 1, 0))
          return
        }
        setItems(result.items)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, '옷장을 불러오지 못했어요.'))
      })
      .finally(() => {
        if (!controller.signal.aborted && !movedBack) setIsFetching(false)
      })
    return () => controller.abort()
  }, [filter, page, attempt])

  // 요청을 다시 보내는 상태 변화는 전부 이벤트 핸들러에서 — effect 는 fetch 동기화만 한다
  function changeFilter(next: ClosetFilter) {
    setItems(null)
    setError('')
    setIsFetching(true)
    setPage(0)
    setFilter(next)
  }

  function goToPage(next: number) {
    if (isFetching || next === page || next < 0 || next >= totalPages) return
    setItems(null)
    setError('')
    setIsFetching(true)
    setPage(next)
  }

  /** 삭제 후 현재 페이지를 서버 기준으로 다시 맞춘다 */
  function refetch() {
    setError('')
    setIsFetching(true)
    setAttempt((count) => count + 1)
  }

  return { filter, changeFilter, page, totalPages, goToPage, items, error, isFetching, refetch }
}
