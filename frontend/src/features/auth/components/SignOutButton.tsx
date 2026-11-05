import { logout } from '../logout'

export function SignOutButton() {
  return (
    <button type="button" onClick={() => void logout()}>
      로그아웃
    </button>
  )
}
