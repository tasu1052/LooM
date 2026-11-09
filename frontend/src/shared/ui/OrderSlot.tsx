import { Reorder } from 'motion/react'
import { useState } from 'react'
import { cn } from '../utils/cn'
import connector from '../../assets/figma/order-connector.svg'

export type OrderSlotItem = {
  id: string
  category: string
  label: string
  required: boolean
  removed?: boolean
}
type Props = {
  items: OrderSlotItem[]
  onReorder: (items: OrderSlotItem[]) => void
  onToggle: (id: string) => void
}

/** 추천 순서를 드래그나 방향키로 변경하고 선택 항목을 제외·복구한다. */
export function OrderSlot({ items, onReorder, onToggle }: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  function move(index: number, direction: number) {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= items.length) return
    const next = [...items]
    ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
    onReorder(next)
  }
  return (
    <Reorder.Group
      axis="y"
      values={items}
      onReorder={onReorder}
      className="m-0 flex list-none flex-col gap-[22px] p-0"
    >
      {items.map((item, index) => (
        <Reorder.Item
          key={item.id}
          value={item}
          className={cn(
            'relative flex min-h-[94px] items-center gap-6 border border-dashed border-line bg-surface p-5',
            item.removed && 'opacity-35',
            draggingId === item.id && 'border-2 border-solid border-accent',
          )}
          whileDrag={{ zIndex: 1 }}
          onDragStart={() => setDraggingId(item.id)}
          onDragEnd={() => setDraggingId(null)}
        >
          <span className="font-display text-display-subtitle text-fg-muted italic">
            {item.removed
              ? '—'
              : String(items.slice(0, index + 1).filter((entry) => !entry.removed).length).padStart(
                  2,
                  '0',
                )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="font-mono text-label-mono-small text-fg-muted uppercase">
              {item.category} · {item.required ? '필수' : '선택'}
            </span>
            <span className="text-ui-item-name">
              {item.label}
              {item.removed && ' · 이번엔 빼기'}
            </span>
          </span>
          {!item.required && (
            <button
              type="button"
              aria-label={item.label + (item.removed ? ' 복구' : ' 제외')}
              onClick={() => onToggle(item.id)}
              className="border-0 bg-transparent p-2"
            >
              {item.removed ? '+' : '×'}
            </button>
          )}
          <button
            type="button"
            aria-label={item.label + ' 순서 이동'}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault()
                move(index, event.key === 'ArrowUp' ? -1 : 1)
              }
            }}
            className="cursor-grab border-0 bg-transparent p-2 text-fg-muted"
          >
            ⠿
          </button>
          {index < items.length - 1 && (
            <img src={connector} alt="" className="absolute -bottom-3 left-[29px] rotate-90" />
          )}
        </Reorder.Item>
      ))}
    </Reorder.Group>
  )
}
