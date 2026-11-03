import { Link } from 'react-router'
import { Logo, type LogoProps } from './Logo'

/**
 * 홈으로 가는 로고 링크. TopNav · 인증 화면 왼쪽 위에 쓴다.
 * 로고 모양만 필요하면 Logo 를 쓴다.
 */
export function Brand({ tone = 'ink' }: Pick<LogoProps, 'tone'>) {
  return (
    <Link to="/home" aria-label="Loom 홈" className="inline-flex no-underline">
      <Logo tone={tone} />
    </Link>
  )
}
