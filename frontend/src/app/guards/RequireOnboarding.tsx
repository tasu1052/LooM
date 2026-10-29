import { Navigate, Outlet } from 'react-router'
import { useSession } from '../../shared/auth/useSession'

export function RequireOnboarding() {
  const { onboardingCompleted } = useSession()
  if (!onboardingCompleted) return <Navigate to="/onboarding" replace />
  return <Outlet />
}
