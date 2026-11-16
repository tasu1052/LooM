import { Reorder, useDragControls } from 'motion/react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { OrderSlotItem } from '../../../shared/ui/OrderSlot'
import { cn } from '../../../shared/utils/cn'

/** 옷마다 고유한 색. 번호와 실 위 점(매듭)이 이 색을 따라간다 */
const COLORS: Record<string, string> = {
  TOP: 'var(--color-fg)',
  BOTTOM: 'var(--color-accent)',
  OUTER: '#8a8a8a',
}
const REMOVED_COLOR = 'var(--color-line)'
const colorOf = (item: OrderSlotItem) => COLORS[item.id] ?? COLORS.OUTER

/** 실 곡선 좌표계: 칸 하나 = 140 × 200 */
const SLOT = 200
/** 실이 행 가운데에서 좌우로 비켜나는 폭 */
const SWAY = 22
const DRAW_SECONDS = 1.1

type Props = {
  items: OrderSlotItem[]
  onReorder: (items: OrderSlotItem[]) => void
  onToggle: (id: string) => void
}

/**
 * 오른쪽 순서 리스트 (step-order-split 확정안을 QA 로 다듬음). 왼쪽엔 실 한 가닥이 고정돼 있고 상자(행)만 움직인다.
 * 행을 끌거나 (터치는 손잡이) 손잡이에서 ↑/↓ 로 순서를 바꾸고, 놓는 순간 실을 새 순서로 다시 엮는다
 */
export function OrderThreadList({ items, onReorder, onToggle }: Props) {
  const [highlightId, setHighlightId] = useState<string | null>(null)
  // 끄는 동안엔 끌기 전 순서로 실을 그대로 두고, 놓으면 새 순서로 다시 그린다
  const [frozen, setFrozen] = useState<OrderSlotItem[] | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const threadItems = frozen ?? items
  // 순서 · 아우터 포함 여부가 바뀔 때마다 실을 지웠다가 위에서부터 다시 그린다 (key 로 다시 마운트)
  const weaveKey = threadItems.map((item) => item.id + (item.removed ? '-' : '')).join('|')

  function flash(id: string) {
    setHighlightId(id)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setHighlightId(null), 900)
  }

  function move(index: number, direction: number) {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= items.length) return
    const next = [...items]
    ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
    onReorder(next)
    flash(items[index].id)
  }

  // 뺀 옷은 번호를 건너뛴다 (01 · 02 · —)
  const positions = items.reduce<(number | null)[]>((acc, item) => {
    const last = acc.findLast((value) => value !== null) ?? 0
    return [...acc, item.removed ? null : last + 1]
  }, [])

  return (
    <div className="grid h-full grid-cols-[clamp(64px,8vw,140px)_minmax(0,1fr)] gap-[clamp(12px,1.6vw,24px)] border-0 border-y border-solid border-line-strong">
      <Thread items={threadItems} weaveKey={weaveKey} />
      <Reorder.Group
        as="ol"
        axis="y"
        values={items}
        onReorder={onReorder}
        aria-label="엮는 순서"
        className="m-0 flex h-full list-none flex-col p-0"
      >
        {items.map((item, index) => (
          <OrderRow
            key={item.id}
            item={item}
            position={positions[index]}
            highlighted={highlightId === item.id}
            onDragStart={() => setFrozen(items)}
            onDropped={() => {
              setFrozen(null)
              flash(item.id)
            }}
            onMove={(direction) => move(index, direction)}
            onToggle={() => onToggle(item.id)}
          />
        ))}
      </Reorder.Group>
    </div>
  )
}

/** 점들을 부드럽게 지나는 곡선 (Catmull-Rom → 3차 베지어). 칸 경계에서 잘록해지지 않는다 */
function smoothPath(points: [number, number][]) {
  const at = (index: number) => points[Math.max(0, Math.min(points.length - 1, index))]
  let d = `M${points[0][0]} ${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`
  }
  return d
}

/**
 * 검은 실 한 가닥이 리스트 전체 높이를 한 번에 흐르고, 행마다 가운데 높이에 그 옷 색의 작은 점(매듭)이 꿰여 있다.
 * 점은 '자주 쓰는 순서' 선택 점과 같은 8px — 원형은 점에만 쓴다 (styles/theme.css).
 * 실은 오른쪽 · 왼쪽 · 오른쪽으로 번갈아 흔들리고, 곡선은 자리(칸)로만 정해진다.
 * 순서가 바뀌면 점 색만 바뀐 채 실을 위에서부터 다시 그리고, 점은 실이 닿을 때 차례로 맺힌다.
 * 점은 SVG 가 아니라 HTML 이라 화면 비율이 달라도 찌그러지지 않는다
 */
function Thread({ items, weaveKey }: { items: OrderSlotItem[]; weaveKey: string }) {
  const height = SLOT * items.length
  const knots = items.map((_, index): [number, number] => [
    index % 2 === 0 ? 70 + SWAY : 70 - SWAY,
    (index + 0.5) * SLOT,
  ])
  const d = smoothPath([[70, 0], ...knots, [70, height]])
  return (
    <div aria-hidden className="relative h-full">
      <svg
        viewBox={`0 0 140 ${height}`}
        preserveAspectRatio="none"
        className="absolute inset-0 block h-full w-full"
      >
        <path
          key={weaveKey}
          d={d}
          fill="none"
          stroke="var(--color-fg)"
          strokeWidth={2.5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="order-thread"
          style={{ animationDuration: `${DRAW_SECONDS}s` }}
        />
      </svg>
      {items.map((item, index) => (
        <span
          key={`${weaveKey}-${index}`}
          className={cn(
            'order-knot absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full',
            item.removed && 'border border-solid border-line bg-surface',
          )}
          style={{
            left: `${(knots[index][0] / 140) * 100}%`,
            top: `${(knots[index][1] / height) * 100}%`,
            backgroundColor: item.removed ? undefined : colorOf(item),
            animationDelay: `${(DRAW_SECONDS * (index + 0.5)) / items.length}s`,
          }}
        />
      ))}
    </div>
  )
}

type RowProps = {
  item: OrderSlotItem
  /** 뺀 아우터는 null → "—" */
  position: number | null
  highlighted: boolean
  onDragStart: () => void
  onDropped: () => void
  onMove: (direction: number) => void
  onToggle: () => void
}

function OrderRow({
  item,
  position,
  highlighted,
  onDragStart,
  onDropped,
  onMove,
  onToggle,
}: RowProps) {
  const controls = useDragControls()
  const [dragging, setDragging] = useState(false)
  const removed = position === null
  const color = removed ? REMOVED_COLOR : colorOf(item)
  const hint = removed
    ? '이번엔 빼고 엮어요'
    : position === 1
      ? '먼저 골라요'
      : '앞에 고른 옷에 맞춰 추천해요'

  // 마우스는 행 어디서나 끌고, 터치는 손잡이에서만 → 모바일에서 리스트 위로도 화면이 스크롤된다
  function startFromRow(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    if ((event.target as HTMLElement).closest('button')) return
    controls.start(event)
  }

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onPointerDown={startFromRow}
      onDragStart={() => {
        setDragging(true)
        onDragStart()
      }}
      onDragEnd={() => {
        setDragging(false)
        onDropped()
      }}
      whileDrag={{ zIndex: 1 }}
      className={cn(
        'relative grid min-h-[150px] flex-1 cursor-grab grid-cols-[minmax(0,1fr)_auto] items-stretch gap-[clamp(12px,1.6vw,24px)] border-0 border-t border-solid border-[#e2e2e2] pr-5 pl-1 transition-[background-color] duration-600 select-none first:border-t-0 active:cursor-grabbing',
        highlighted ? 'bg-[#eef0f5]' : 'bg-surface',
        removed && 'opacity-38',
        dragging && 'opacity-35',
      )}
    >
      <div className="flex min-w-0 flex-col items-start justify-center py-5">
        <span
          className="font-display text-[clamp(34px,3.4vw,48px)] leading-none italic"
          style={{ color }}
        >
          {removed ? '—' : String(position).padStart(2, '0')}
        </span>
        <span className="mt-3 font-mono text-[10px] font-medium tracking-[0.12em] text-[#999] uppercase">
          {item.category}
        </span>
        <span className="mt-1 text-[24px] leading-tight font-bold text-fg">{item.label}</span>
        <span className="mt-1 w-full truncate text-[13px] text-fg-muted">{hint}</span>
      </div>
      <div className="flex items-center gap-2">
        {!item.required && (
          <button
            type="button"
            aria-label={item.label + (removed ? ' 복구' : ' 제외')}
            onClick={onToggle}
            className="flex size-8 cursor-pointer items-center justify-center border border-solid border-line bg-surface p-0 text-[16px] text-fg"
          >
            {removed ? '+' : '×'}
          </button>
        )}
        <button
          type="button"
          aria-label={item.label + ' 순서 이동'}
          onPointerDown={(event) => controls.start(event)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault()
              onMove(event.key === 'ArrowUp' ? -1 : 1)
            }
          }}
          className="grid cursor-grab touch-none grid-cols-2 gap-1 border-0 bg-transparent p-2"
        >
          {Array.from({ length: 6 }, (_, dot) => (
            <span key={dot} aria-hidden className="size-1 rounded-full bg-[#999]" />
          ))}
        </button>
      </div>
    </Reorder.Item>
  )
}
