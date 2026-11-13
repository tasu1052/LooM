import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '../shared/ui/Button'
import { buttonVariants } from '../shared/ui/buttonVariants'
import { cn } from '../shared/utils/cn'

/** 끊긴 실 한 가닥. 랜딩의 "엮기" 모티프를 이어 간다 */
function BrokenThread() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 320 24"
      className="h-6 w-full max-w-80 text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
    >
      <path d="M0 12 C 40 4, 80 20, 120 12 S 142 6, 146 10" />
      <path d="M174 14 C 180 18, 200 20, 220 12 S 280 4, 320 12" />
      <circle cx="160" cy="12" r="2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export default function NotFoundPage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // 주소를 직접 입력해 들어왔으면 돌아갈 곳이 없다
  const canGoBack = window.history.length > 1

  return (
    <section
      aria-labelledby="not-found-title"
      className="mx-auto flex max-w-180 flex-col items-start gap-7 py-10 lg:py-20"
    >
      <p className="m-0 flex items-center gap-3.5">
        <span className="font-mono text-label-mono text-fg-accent uppercase">● Lost thread</span>
        <span aria-hidden className="h-px w-12 bg-line-strong" />
        <span className="font-mono text-label-mono text-fg-muted uppercase">N° 404</span>
      </p>

      {/* 큰 크기에선 opsz 가 자동으로 올라가 헤어라인이 흐려진다 → 본문용 광학 크기로 고정 */}
      <p
        aria-hidden
        className="m-0 font-display text-display-panel font-medium text-fg [font-variation-settings:'opsz'_11] lg:text-display-statement"
      >
        4<em className="text-fg-accent italic">0</em>4
      </p>

      <BrokenThread />

      <div className="flex w-full flex-col gap-3">
        <h1 id="not-found-title" className="m-0 text-heading-page text-fg">
          페이지를 찾을 수 없어요
        </h1>
        <p className="m-0 max-w-105 text-body-default text-fg-secondary">
          존재하지 않는 주소를 입력하셨거나, 요청하신 페이지의 주소가 변경, 삭제되어 찾을 수
          없습니다.
        </p>
        <p className="m-0 font-mono text-label-mono-small break-all text-fg-muted uppercase">
          Requested · {pathname}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link to="/" className={cn(buttonVariants({ variant: 'primary' }))}>
          홈으로 돌아가기
        </Link>
        {canGoBack && (
          <Button variant="secondary" onClick={() => navigate(-1)}>
            이전 페이지
          </Button>
        )}
      </div>
    </section>
  )
}
