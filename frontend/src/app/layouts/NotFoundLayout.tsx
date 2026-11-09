import { Link, Outlet } from 'react-router'
import { useSession } from '../../shared/auth/useSession'
import { Logo } from '../../shared/ui/Logo'
import { AppLayout } from './AppLayout'

/**
 * 캐치올(404) 전용 셸. 로그인 상태면 평소 셸(AppLayout)을, 아니면 네비 · 로그아웃 없이
 * 로고 헤더만 보여 준다 — 비로그인 방문자에게 로그인용 셸이 보이지 않도록 (S15P31A104-138)
 */
export function NotFoundLayout() {
  const { status } = useSession()
  if (status === 'authenticated') return <AppLayout />
  return (
    <div className="app-shell">
      <header className="flex h-19 items-center border-b border-line-strong px-5 lg:px-14">
        <Link to="/" aria-label="Loom 홈" className="inline-flex no-underline">
          <Logo />
        </Link>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
