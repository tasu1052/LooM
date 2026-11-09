import type { OrderSlotItem } from '../../shared/ui/OrderSlot'

export const INITIAL_ORDER: OrderSlotItem[] = [
  { id: 'TOP', category: 'TOP', label: '상의', required: true },
  { id: 'BOTTOM', category: 'BOTTOM', label: '하의', required: true },
  { id: 'OUTER', category: 'OUTER', label: '아우터', required: false },
]
