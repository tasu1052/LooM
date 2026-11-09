import { DISPLAY_NAME_STORAGE_KEY } from './storageKeys'

/**
 * 마지막으로 받아 온 내 닉네임 (USER-01). 홈 문장처럼 첫 화면에 이름이 들어가는 곳이
 * 매번 서버 응답을 기다리며 비었다가 튀지 않도록, 같은 탭에서는 기억해 둔 이름으로 먼저 그린다.
 * 다른 계정이 이어서 쓸 수 있으므로 로그인 · 로그아웃 때 지운다 (session.ts).
 */
export function getCachedDisplayName(): string | null {
  try {
    return sessionStorage.getItem(DISPLAY_NAME_STORAGE_KEY)
  } catch {
    return null
  }
}

export function cacheDisplayName(name: string) {
  try {
    sessionStorage.setItem(DISPLAY_NAME_STORAGE_KEY, name)
  } catch {
    // 저장소가 막혀 있으면 매번 서버 응답을 기다린다.
  }
}

export function clearDisplayName() {
  try {
    sessionStorage.removeItem(DISPLAY_NAME_STORAGE_KEY)
  } catch {
    // 저장소가 막혀 있으면 지울 것도 없다.
  }
}
