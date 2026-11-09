import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** 나가는 글자 애니메이션 길이 (App.css 의 home-morph-* 와 맞춘다) */
const LEAVE_MS = 420

type MorphWordProps = {
  /** 보여줄 값. 빈 문자열이면 폭 0 으로 접힌다 */
  text: string
  /** 인디고 밑줄. 값을 고르지 않은 자리("어떤")는 밑줄 없이 둔다 */
  underline: boolean
}

/**
 * 홈 문장 속 고른 값 (Figma 04b 메인 홈). 값이 바뀌면 글자만 틱 바뀌지 않고
 * 폭이 새 값 길이로 늘거나 줄며(밑줄도 같이), 이전 값은 위로 빠지고 새 값은 아래에서 올라온다.
 * 폭은 상태 없이 DOM 에 직접 쓴다 — ResizeObserver 가 값 변경 · 글꼴 로드 · 화면 크기 변화를 모두 잡는다.
 */
export function MorphWord({ text, underline }: MorphWordProps) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(text)
  const [version, setVersion] = useState(0)
  const [leaving, setLeaving] = useState<{ text: string; version: number } | null>(null)

  // 값이 바뀐 렌더에서 이전 값을 "나가는 글자" 로 넘긴다 (렌더 중 상태 조정 패턴)
  if (shown !== text) {
    setLeaving({ text: shown, version })
    setVersion(version + 1)
    setShown(text)
  }

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => setLeaving(null), LEAVE_MS)
    return () => window.clearTimeout(timer)
  }, [leaving])

  useLayoutEffect(() => {
    const box = boxRef.current
    const inner = textRef.current
    if (!box || !inner) return
    const fit = () => {
      box.style.width = `${inner.offsetWidth}px`
    }
    // 첫 측정은 애니메이션 없이 맞추고, 그 뒤부터 폭이 움직인다
    fit()
    requestAnimationFrame(() => {
      box.dataset.ready = 'true'
    })
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [])

  return (
    <span ref={boxRef} className="home-morph" data-underline={underline || undefined}>
      <span ref={textRef} className="home-morph-text">
        {/* 바뀔 때마다 새로 붙여서 올라오는 애니메이션을 다시 건다. 첫 값은 그대로 둔다 */}
        <span key={version} className={version > 0 ? 'home-morph-enter' : undefined}>
          {text}
        </span>
      </span>
      {leaving && (
        <span key={`out-${leaving.version}`} aria-hidden className="home-morph-leave">
          {leaving.text}
        </span>
      )}
      <span aria-hidden className="home-morph-line" />
    </span>
  )
}
