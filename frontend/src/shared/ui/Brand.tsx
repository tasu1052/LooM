import { Link } from 'react-router'
import { Logo, type LogoProps } from './Logo'

/**
 * 홈으로 가는 로고 링크. TopNav · 인증 화면 왼쪽 위에 쓴다.
 * 로고 모양만 필요하면 Logo 를 쓴다.
 *
 * - `to`: 기본은 로그인 후 홈(/home). 비로그인 화면(로그인 · 회원가입)은 랜딩(/)으로 보낸다
 */
export function Brand({ tone = 'ink', to = '/home' }: Pick<LogoProps, 'tone'> & { to?: string }) {
  return (
    <Link to={to} aria-label="Loom 홈" className="inline-flex no-underline">
      <Logo tone={tone} />
    </Link>
  )
}
