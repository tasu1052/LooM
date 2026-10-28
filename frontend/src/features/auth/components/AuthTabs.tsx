import { Link } from 'react-router'
import { tabClassName } from '../../../shared/ui/tabVariants'
import { cn } from '../../../shared/utils/cn'

const TABS = [
  { key: 'login', label: '로그인', to: '/login' },
  { key: 'signup', label: '회원가입', to: '/signup' },
] as const

// 로그인 | 회원가입은 페이지 이동이라 Tab(role=tab) 대신 링크에 Tab 모양(Medium)을 입힌다
export function AuthTabs({ active }: { active: 'login' | 'signup' }) {
  return (
    <nav className="auth-tabs" aria-label="계정 메뉴">
      {TABS.map((tab) =>
        tab.key === active ? (
          <h1 key={tab.key} className={tabClassName({ size: 'md', active: true })}>
            {tab.label}
          </h1>
        ) : (
          <Link
            key={tab.key}
            to={tab.to}
            className={cn(tabClassName({ size: 'md' }), 'no-underline hover:text-fg-secondary')}
          >
            {tab.label}
          </Link>
        ),
      )}
    </nav>
  )
}
