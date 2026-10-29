import { Navigate, Outlet } from 'react-router'
import { useSession } from '../../shared/auth/useSession'
import { SessionBoundary } from '../components/SessionBoundary'

export function PublicOnly() {
  const { status, onboardingCompleted } = useSession()
  if (status === 'checking' || status === 'error') return <SessionBoundary />
  if (status === 'authenticated')
    return <Navigate to={onboardingCompleted ? '/' : '/onboarding'} replace />
  return <Outlet />
}
