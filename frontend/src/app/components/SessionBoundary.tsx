import { session } from '../../shared/auth/session'
import { useSession } from '../../shared/auth/useSession'

export function SessionBoundary() {
  const state = useSession()
  if (state.status === 'checking') return <p role="status">로그인 정보를 확인하고 있어요.</p>
  return (
    <section className="status-panel" aria-label="연결 확인">
      <p role="alert">{state.error}</p>
      <div className="actions">
        <button type="button" onClick={session.retryVerification}>
          다시 시도
        </button>
        <button type="button" onClick={session.signOut}>
          로그인으로 돌아가기
        </button>
      </div>
    </section>
  )
}
