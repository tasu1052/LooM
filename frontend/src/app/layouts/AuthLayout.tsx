import { Outlet, useLocation } from 'react-router'
import { Brand } from '../../shared/ui/Brand'
import loginRope from '../../assets/figma/auth-rope-login.svg'
import signupRope from '../../assets/figma/auth-rope-signup.svg'
export function AuthLayout() {
  const path = useLocation().pathname
  const isSignup = path === '/signup' || path === '/dev/social-signup-preview'
  return (
    <div
      className={
        'auth-shell' +
        (isSignup ? ' auth-shell--signup' : path === '/login' ? ' auth-shell--login' : '')
      }
    >
      <a className="skip-link" href="#main-content">
        본문으로 이동
      </a>
      <aside className="auth-brand-panel" aria-label="Loom 소개">
        {/* 밧줄 그림(.auth-rope) 위에 올린다 */}
        <div className="relative z-1 self-start">
          <Brand tone="inverse" to="/" />
        </div>
        <div className="auth-rope" aria-hidden="true">
          <img src={isSignup ? signupRope : loginRope} alt="" />
        </div>
        <div className="auth-brand-copy">
          <p className="label-mono">{isSignup ? 'JOIN LOOM' : 'WELCOME BACK'}</p>
          <p className="auth-display">
            {isSignup ? (
              <>
                Start
                <br />
                <em>weaving.</em>
              </>
            ) : (
              <>
                Your stylist
                <br />
                is <em>waiting.</em>
              </>
            )}
          </p>
          <p className="auth-lead">
            {isSignup
              ? '가입하고 3분이면 나만의 스타일리스트가 준비돼요.'
              : '취향을 엮어, 하나의 스타일로.'}
          </p>
        </div>
      </aside>
      <main id="main-content" className="auth-content">
        <Outlet />
      </main>
    </div>
  )
}
