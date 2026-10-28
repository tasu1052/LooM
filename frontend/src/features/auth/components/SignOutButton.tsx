import { session } from '../../../shared/auth/session'

export function SignOutButton() {
  return (
    <button type="button" onClick={session.signOut}>
      로그아웃
    </button>
  )
}
