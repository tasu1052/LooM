import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { session } from '../../shared/auth/session'
import { useSession } from '../../shared/auth/useSession'
import { Button } from '../../shared/ui/Button'
import { Logo } from '../../shared/ui/Logo'

/**
 * 저장된 로그인 정보를 서버에 확인하는 동안(checking) · 확인하지 못했을 때(error) 보여주는 화면.
 * 401 은 여기 오지 않는다 — client 가 세션을 비우고 로그인으로 보낸다. error 는 서버 꺼짐 · 장애 · 네트워크 끊김이다.
 */
export function SessionBoundary() {
  const state = useSession()
  const navigate = useNavigate()

  if (state.status === 'checking') {
    return (
      <Shell>
        <p role="status" className="m-0 text-body-default text-fg-secondary">
          로그인 정보를 확인하고 있어요.
        </p>
      </Shell>
    )
  }

  return (
    <Shell>
      <section aria-labelledby="session-error-title" className="flex flex-col gap-6">
        <span className="font-mono text-label-mono text-fg-accent uppercase">Connection</span>
        <div className="flex flex-col gap-3">
          <h1 id="session-error-title" className="m-0 text-heading-panel text-fg">
            연결이 잠시 끊겼어요
          </h1>
          <p role="alert" className="m-0 text-body-default text-fg-secondary">
            {state.error}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={session.retryVerification}>다시 시도</Button>
          <Button
            variant="secondary"
            onClick={() => {
              session.signOut()
              // / 에서는 비로그인이면 랜딩이 뜬다. 버튼 이름대로 로그인 화면으로 보낸다
              navigate('/login', { replace: true })
            }}
          >
            로그인으로 돌아가기
          </Button>
        </div>
      </section>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-page">
      <header className="flex h-19 items-center border-b border-line-strong px-5 lg:px-14">
        <Logo />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 py-14">
        <div className="w-full max-w-105">{children}</div>
      </main>
    </div>
  )
}
