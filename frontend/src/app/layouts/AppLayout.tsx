import { Link, Outlet } from 'react-router'
import { Avatar } from '../../shared/ui/Avatar'
import { TopNav } from '../../shared/ui/TopNav'
import { logout } from '../../features/auth/logout'

const NAV_ITEMS = [
  { label: '홈', to: '/home', end: true },
  { label: '추천', to: '/recommend' },
  { label: '옷장', to: '/closet' },
]

export function AppLayout() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        본문으로 이동
      </a>
      <TopNav
        items={NAV_ITEMS}
        right={
          <div className="flex items-center gap-5 max-sm:gap-4">
            <button
              type="button"
              aria-label="상단 로그아웃"
              className="cursor-pointer border-0 bg-transparent p-0 text-ui-landing-nav text-fg uppercase hover:text-fg-accent"
              onClick={() => void logout()}
            >
              Log out
            </button>
            <Link to="/mypage" aria-label="마이페이지" className="inline-flex no-underline">
              <Avatar initial="나" />
            </Link>
          </div>
        }
      />
      <main id="main-content" className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
