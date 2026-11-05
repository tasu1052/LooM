import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Brand } from '../../shared/ui/Brand'

// 문의 창구. Google OAuth 동의 화면 · 앱 검증에 실제로 받을 수 있는 주소를 넣는다.
export const LEGAL_CONTACT_EMAIL = 'a104loom@gmail.com'
export const LEGAL_EFFECTIVE_DATE = '2026년 11월 4일'

export function LegalDocument({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="flex items-center justify-between border-b border-line-strong px-5 py-5 lg:px-14">
        <Link to="/" aria-label="Loom 홈">
          <Brand />
        </Link>
        <nav className="flex gap-4 text-body-caption text-fg-muted">
          <Link to="/terms">이용약관</Link>
          <Link to="/privacy">개인정보처리방침</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12 leading-relaxed [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:my-2 [&_table]:my-3 [&_table]:w-full [&_table]:text-sm [&_td]:border [&_td]:border-line-strong [&_td]:p-2 [&_th]:border [&_th]:border-line-strong [&_th]:p-2 [&_th]:text-left">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-body-caption text-fg-muted">시행일: {LEGAL_EFFECTIVE_DATE}</p>
        {children}
      </main>
    </div>
  )
}
