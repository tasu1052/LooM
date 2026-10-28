import { Link } from 'react-router'
export function AuthTabs({ active }: { active: 'login' | 'signup' }) {
  return (
    <nav className="auth-tabs" aria-label="계정 메뉴">
      {active === 'login' ? (
        <h1 className="auth-tab auth-tab--active">로그인</h1>
      ) : (
        <Link className="auth-tab" to="/login">
          로그인
        </Link>
      )}
      {active === 'signup' ? (
        <h1 className="auth-tab auth-tab--active">회원가입</h1>
      ) : (
        <Link className="auth-tab" to="/signup">
          회원가입
        </Link>
      )}
    </nav>
  )
}
