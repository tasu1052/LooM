import type { RecommendItem } from './types'

/** 한 번에 보여주는 후보 수. AI 는 최대 40개를 주고 화면은 8개씩 보여준다 (#96) */
export const PAGE_SIZE = 8

export type CandidatePage = {
  /** 지금 화면의 카드. 점수 순서(응답 순서)를 지킨다 */
  page: RecommendItem[]
  /** 이번 바퀴에서 이미 보여준 카드 id */
  seen: ReadonlySet<number>
}

/** 처음 화면: 점수 상위 8개. 응답이 점수 내림차순이다 (#96) */
export function firstPage(items: RecommendItem[]): CandidatePage {
  const page = items.slice(0, PAGE_SIZE)
  return { page, seen: new Set(page.map((item) => item.clothesId)) }
}

/**
 * "다른 추천 보기" (#96). API 를 다시 부르지 않고, 이번 바퀴에서 아직 안 본 카드 중 8개를 무작위로 고른다.
 * 남은 게 8개 미만이면 남은 만큼만 보여주고, 다 봤으면 지금 화면을 뺀 전체에서 새 바퀴를 시작한다.
 */
export function nextPage(
  items: RecommendItem[],
  current: CandidatePage,
  random: () => number = Math.random,
): CandidatePage {
  let pool = items.filter((item) => !current.seen.has(item.clothesId))
  let seen = new Set(current.seen)
  if (pool.length === 0) {
    const onScreen = new Set(current.page.map((item) => item.clothesId))
    pool = items.filter((item) => !onScreen.has(item.clothesId))
    seen = new Set()
  }

  // 앞에서부터 PAGE_SIZE 칸만 섞는다 (Fisher–Yates)
  const picked = [...pool]
  const count = Math.min(PAGE_SIZE, picked.length)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (picked.length - i))
    ;[picked[i], picked[j]] = [picked[j], picked[i]]
  }
  const chosen = new Set(picked.slice(0, count).map((item) => item.clothesId))

  const page = items.filter((item) => chosen.has(item.clothesId))
  for (const id of chosen) seen.add(id)
  return { page, seen }
}
