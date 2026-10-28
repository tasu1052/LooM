import { NavLink, Outlet, Link } from 'react-router'
import { Brand } from '../../shared/ui/Brand'
export function AppLayout() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        본문으로 이동
      </a>
      <header className="app-header">
        <div className="app-header-side">
          <Brand />
        </div>
        <nav className="app-nav" aria-label="주요 메뉴">
          <NavLink to="/" end>
            홈
          </NavLink>
          <NavLink to="/recommend">추천</NavLink>
          <NavLink to="/closet">옷장</NavLink>
        </nav>
        <div className="app-header-side app-header-side--right">
          <Link className="avatar" to="/mypage" aria-label="마이페이지">
            나
          </Link>
        </div>
      </header>
      <main id="main-content" className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
