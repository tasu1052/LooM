import { getCachedDisplayName } from '../../../shared/auth/displayName'

/** 로고 세 가닥. 뒤 → 앞 순서로 그린다 (가닥3 → 가닥2 → 가닥1) */
const STRANDS = [
  { d: 'M72 10 C 72 46, 34 56, 50 78 S 54 88 50 92', color: '#A3A3A3', delay: 0, halo: false },
  { d: 'M50 10 C 50 40, 30 52, 50 64 S 62 82 50 92', color: '#2F3E63', delay: 0.25, halo: true },
  { d: 'M28 10 C 28 44, 68 50, 50 72 S 46 86 50 92', color: '#111111', delay: 0.5, halo: true },
]

/**
 * 단벌 추천 대기 화면 — 로고 세 가닥이 실처럼 그려졌다 풀린다 (Pending 시안).
 * 단벌 첫 요청 때만 쓴다. 단계별 세트는 대기가 짧아 쓰지 않는다.
 * 헤일로 = 같은 선을 흰색 · 더 굵게 먼저 깔아 가닥이 교차하는 틈을 만든다.
 * 움직임 줄이기 설정이면 완성된 로고로 멈춘다 (App.css .rec-pending-strand)
 */
export function RecommendPending() {
  const name = getCachedDisplayName()
  return (
    <div
      role="status"
      className="flex min-h-[calc(100dvh-var(--gnb-height,76px)-160px)] flex-col items-center justify-center gap-9 py-12"
    >
      <svg viewBox="0 0 100 100" width="200" height="200" aria-hidden fill="none">
        {STRANDS.map(({ d, color, delay, halo }) => (
          <g key={d}>
            {halo && (
              <path
                d={d}
                pathLength={100}
                stroke="#FFFFFF"
                strokeWidth={6}
                strokeLinecap="round"
                className="rec-pending-strand"
                style={{ animationDelay: `${delay}s` }}
              />
            )}
            <path
              d={d}
              pathLength={100}
              stroke={color}
              strokeWidth={2.2}
              strokeLinecap="round"
              className="rec-pending-strand"
              style={{ animationDelay: `${delay}s` }}
            />
          </g>
        ))}
      </svg>
      <p className="m-0 text-center text-body-default font-medium text-fg">
        {name ? `${name}님을 위한 옷을 찾는 중` : '나를 위한 옷을 찾는 중'}
      </p>
    </div>
  )
}
