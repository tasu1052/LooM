import { Navigate, Outlet } from 'react-router'
import { useSession } from '../../shared/auth/useSession'
import { SessionBoundary } from '../components/SessionBoundary'

export function RequireAuth() {
  const { status } = useSession()
  if (status === 'checking' || status === 'error') return <SessionBoundary />
  if (status === 'anonymous') return <Navigate to="/login" replace />
  return <Outlet />
}
