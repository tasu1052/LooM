import { useEffect, useRef } from 'react'

/*
 * 랜딩 히어로의 밧줄 캔버스 (디자인 핸드오프 README "Interactions" · 목업 startRope()).
 *
 * 세 가닥이 위에서 내려와 분기점 아래에서 한 줄로 꼬인다. 커서 높이로 분기점이 따라오고(lerp 0.07), 마우스가
 * 나가면 40% 지점으로 돌아간다. 클릭하면 전부 꼬이고 다시 클릭하면 풀린다. 앞에 오는 가닥 구간만 흰 헤일로로 교차를
 * 표현한다. prefers-reduced-motion 이면 한 장만 그리고 움직이지 않는다.
 *
 * 그림 좌표는 목업과 같은 800×640 이고, 화면 폭에 맞춰 CSS 로 늘이고 줄인다.
 */

const W = 800
const H = 640
const CX = W / 2
const TWIST_RADIUS = 11
const TWIST_FREQ = 0.05
const STEP = 2
const SPREAD = 84
const REST_SPLIT = 0.4

// 색은 토큰에서 읽는다 (Figma Strands: ink-900 · thread-500 · grey-400, 2.8px). 라벨 색은 Figma 01 랜딩 기준
const STRANDS = [
  { name: '캐주얼', line: '--ink-900', label: '--text-secondary' },
  { name: '클래식', line: '--thread-500', label: '--text-accent' },
  { name: '모던', line: '--grey-400', label: '--text-secondary' },
]

type Point = { x: number; y: number; front: boolean }
type Run = { front: boolean; color: string; points: Point[] }

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function RopeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // 애니메이션 상태는 렌더와 무관해서 ref 에 둔다
  const rope = useRef({ split: REST_SPLIT, target: REST_SPLIT, phase: 0, pulled: false })
  const reducedMotion = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const css = getComputedStyle(canvas)
    const token = (name: string) => css.getPropertyValue(name).trim()
    const halo = token('--bg-page')
    const strands = STRANDS.map((s) => ({ ...s, line: token(s.line), label: token(s.label) }))
    const labelFont = `500 11px ${token('--font-mono')}`

    const draw = () => {
      const s = rope.current
      ctx.clearRect(0, 0, W, H)
      const splitY = s.split * H
      const runs: Run[] = []

      strands.forEach((strand, i) => {
        const points: Point[] = []
        for (let y = -10; y <= H + 10; y += STEP) {
          const twist = smoothstep(splitY - 140, splitY + 50, y)
          const angle = s.phase + y * TWIST_FREQ * twist + i * 2.094
          const loose =
            CX + (i - 1) * SPREAD + Math.sin(y * 0.014 + i * 1.9 + s.phase * 0.7) * 18 * (1 - twist)
          const x = loose * (1 - twist) + (CX + TWIST_RADIUS * Math.sin(angle)) * twist
          points.push({ x, y, front: Math.cos(angle) * twist > 0 })
        }
        // 앞 · 뒤가 바뀌는 지점마다 구간을 끊는다. 이어지도록 직전 점을 구간 시작에 넣는다
        let current: Run | null = null
        points.forEach((point, n) => {
          if (!current || current.front !== point.front) {
            if (current) current.points.push(point)
            current = {
              front: point.front,
              color: strand.line,
              points: n ? [points[n - 1], point] : [point],
            }
            runs.push(current)
          } else current.points.push(point)
        })
      })

      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const stroke = (run: Run, withHalo: boolean) => {
        ctx.beginPath()
        run.points.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
        if (withHalo) {
          ctx.strokeStyle = halo
          ctx.lineWidth = 8
          ctx.stroke()
        }
        ctx.strokeStyle = run.color
        ctx.lineWidth = 2.8
        ctx.stroke()
      }
      // 뒤 구간을 먼저, 앞 구간을 나중에 그려 꼬임이 겹쳐 보이게 한다
      runs.filter((r) => !r.front).forEach((r) => stroke(r, false))
      runs.filter((r) => r.front).forEach((r) => stroke(r, true))

      // 분기점이 위로 올라가면(꼬임) 가닥 이름이 사라진다
      ctx.globalAlpha = smoothstep(0.06, 0.26, s.split)
      ctx.font = labelFont
      ctx.textAlign = 'center'
      strands.forEach((strand, i) => {
        ctx.fillStyle = strand.label
        ctx.fillText(
          strand.name,
          CX + (i - 1) * SPREAD + Math.sin(i * 1.9 + s.phase * 0.7) * 18,
          26,
        )
      })
      ctx.globalAlpha = 1
    }

    // matchMedia · IntersectionObserver 가 없는 환경(jsdom 등)에서는 움직임 · 화면 밖 정지를 건너뛴다
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let raf = 0
    let visible = true

    // 목업 값(lerp 0.07 · phase 0.022)은 60fps 한 프레임 기준이다. 120Hz 화면에서 두 배 빨라지지 않게 경과 시간으로 맞춘다
    let last = 0
    const tick = (now: number) => {
      const frames = last ? Math.min(4, (now - last) / (1000 / 60)) : 1
      last = now
      const s = rope.current
      s.split += (s.target - s.split) * (1 - Math.pow(1 - 0.07, frames))
      s.phase += 0.022 * frames
      draw()
      raf = requestAnimationFrame(tick)
    }
    const start = () => {
      cancelAnimationFrame(raf)
      last = 0
      reducedMotion.current = motion?.matches ?? false
      if (reducedMotion.current) {
        Object.assign(rope.current, { split: REST_SPLIT, target: REST_SPLIT, pulled: false })
        draw()
      } else if (visible) raf = requestAnimationFrame(tick)
    }

    // 화면 밖에서는 멈춘다
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            if (visible) start()
            else cancelAnimationFrame(raf)
          })
    observer?.observe(canvas)
    motion?.addEventListener('change', start)
    start()

    return () => {
      cancelAnimationFrame(raf)
      observer?.disconnect()
      motion?.removeEventListener('change', start)
    }
  }, [])

  const follow = (clientY: number) => {
    const canvas = canvasRef.current
    const s = rope.current
    if (!canvas || s.pulled || reducedMotion.current) return
    const rect = canvas.getBoundingClientRect()
    s.target = Math.min(0.95, Math.max(0.08, (clientY - rect.top) / rect.height))
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="block h-full w-full cursor-ns-resize"
      onPointerMove={(e) => follow(e.clientY)}
      onPointerLeave={() => {
        if (!rope.current.pulled) rope.current.target = REST_SPLIT
      }}
      onClick={() => {
        if (reducedMotion.current) return
        const s = rope.current
        s.pulled = !s.pulled
        s.target = s.pulled ? -0.25 : REST_SPLIT
      }}
    />
  )
}
