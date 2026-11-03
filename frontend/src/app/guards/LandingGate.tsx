import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { useSession } from '../../shared/auth/useSession'
import { SessionBoundary } from '../components/SessionBoundary'

/**
 * `/` 전용. 비로그인이면 랜딩을, 로그인했으면 안쪽 라우트(/home 으로 이동, 온보딩 전이면 RequireOnboarding 이 온보딩으로)를 보여준다.
 */
export function LandingGate({ landing }: { landing: ReactNode }) {
  const { status } = useSession()
  if (status === 'checking' || status === 'error') return <SessionBoundary />
  if (status === 'anonymous') return landing
  return <Outlet />
}
