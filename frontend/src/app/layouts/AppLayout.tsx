import { Link, Outlet } from 'react-router'
import { Avatar } from '../../shared/ui/Avatar'
import { TopNav } from '../../shared/ui/TopNav'

const NAV_ITEMS = [
  { label: '홈', to: '/', end: true },
  { label: '추천', to: '/recommend' },
  { label: '옷장', to: '/closet' },
  { label: '코디', to: '/outfits' },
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
          <Link to="/mypage" aria-label="마이페이지" className="inline-flex no-underline">
            <Avatar initial="나" />
          </Link>
        }
      />
      <main id="main-content" className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
