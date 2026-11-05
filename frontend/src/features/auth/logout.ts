import { apiRequest } from '../../shared/api/client'
import { session } from '../../shared/auth/session'

export async function logout() {
  const token = session.getSnapshot().accessToken
  try {
    await apiRequest('/auth/logout', {
      method: 'POST',
      auth: false,
      credentials: 'include',
      headers: { 'X-Loom-Client': 'web' },
    })
  } catch {
    // 서버 호출이 실패해도 현재 기기의 세션은 정리한다.
  } finally {
    if (session.getSnapshot().accessToken === token) session.signOut()
  }
}
