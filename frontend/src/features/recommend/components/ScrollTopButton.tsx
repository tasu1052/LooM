import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button'

/**
 * 오른쪽 아래 떠 있는 [맨 위로]. 한 화면(innerHeight) 이상 내려간 상태에서 위로 스크롤할 때만 보인다 (S15P31A104-170).
 * 단벌 추천은 40개 무한 스크롤이라 상단의 [다른 추천 보기] 로 돌아올 길이 필요하다.
 * 내려가는 동안엔 숨겨 모바일 오른쪽 열 카드의 [담기] 를 가리지 않는다 (REC-TC-04).
 */
export function ScrollTopButton() {
  const [visible, setVisible] = useState(false)
  const lastY = useRef(0)
  useEffect(() => {
    lastY.current = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const prev = lastY.current
      lastY.current = y
      if (y < window.innerHeight) setVisible(false)
      else if (y < prev) setVisible(true)
      else if (y > prev) setVisible(false)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  if (!visible) return null
  return (
    <Button
      variant="secondary"
      size="md"
      aria-label="맨 위로"
      className="fixed right-6 bottom-6 z-20 size-11 rounded-full bg-surface px-0 text-2xl"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      ↑
    </Button>
  )
}
