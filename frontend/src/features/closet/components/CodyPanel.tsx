import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { OutfitSlot } from '../../../shared/ui/OutfitSlot'
import { useToast } from '../../../shared/ui/toastContext'
import { createOutfit } from '../api'
import { SLOT_LABELS, type CodyDraft, type Slot } from '../types'

/** 옷장 코디 슬롯. 담는 순서와 상관없이 상의 · 하의 · 아우터 순으로 보여 준다 */
const PANEL_SLOTS: Slot[] = ['top', 'bottom', 'outer']

type Props = {
  draft: CodyDraft
  onRemoveSlot: (slot: Slot) => void
  /** 비우기 · 저장 성공 후 조합을 비운다 */
  onReset: () => void
}

/**
 * 내 코디 엮기 (Figma 07 Outfit Builder · OUTFIT-01). 왼쪽 옷장에서 누른 옷이 담기는 대로 쌓이고(상의 · 하의 · 아우터 순),
 * [내 코디에 저장] 으로 코디를 만든다. 화면 위쪽에 떠서 스크롤해도 따라온다.
 * 만든 코디 목록과 실시간 착장 진입은 "내 코디" 탭(/outfits)에만 둔다.
 */
export function CodyPanel({ draft, onRemoveSlot, onReset }: Props) {
  const showToast = useToast()
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)

  // 담은 옷만 보여 준다. 정해진 칸을 순서대로 채우라고 하지 않는다
  const picked = PANEL_SLOTS.filter((slot) => draft.slots[slot])
  const hasRoom = picked.length < PANEL_SLOTS.length
  // 필수 슬롯 없음 — 1벌 이상이면 생성 (#100, -149). 아우터 한 벌만으로도 만들 수 있다
  const canCreate = picked.length > 0

  async function handleSave() {
    setIsCreating(true)
    try {
      // 세트를 그대로 담고 안 바꿨으면 유래를 기록한다 (#76)
      await createOutfit(
        draft.fromSetId !== null
          ? { closetOutfitId: draft.fromSetId }
          : {
              clothesList: Object.fromEntries(
                picked.map((slot) => [slot, draft.slots[slot]!.clothesId]),
              ),
            },
      )
      showToast({
        message: '내 코디에 저장했어요',
        action: { label: '내 코디 보기', onClick: () => navigate('/outfits') },
      })
      onReset()
    } catch (err) {
      showToast({ message: getErrorMessage(err, '코디를 만들지 못했어요.') })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <aside aria-label="내 코디 엮기" className="flex flex-col">
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-heading-sub text-fg">내 코디 엮기</h2>
        <button
          type="button"
          onClick={onReset}
          disabled={picked.length === 0}
          className="border-0 bg-transparent p-0 text-body-micro text-fg-muted enabled:hover:text-fg disabled:opacity-30"
        >
          비우기
        </button>
      </div>
      <ol className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
        {picked.map((slot) => {
          const clothes = draft.slots[slot]!
          return (
            // 회색 패널 위에서 담긴 옷 칸은 흰 바탕으로 띄운다
            <li key={slot} className="bg-surface">
              <OutfitSlot
                state="filled"
                category={`${slot.toUpperCase()} · ${SLOT_LABELS[slot]}`}
                item={clothes.available ? (clothes.name ?? '') : '판매 종료'}
                src={clothes.imageUrl}
                alt={clothes.name ?? ''}
                // 세트를 담은 동안은 빼기 없음 — 세트는 통째로만 저장한다 (S15P31A104-181)
                onClear={draft.fromSetId === null ? () => onRemoveSlot(slot) : undefined}
              />
            </li>
          )
        })}
      </ol>
      {/* 빈칸 박스 없이 안내 한 줄만. 단벌 한 벌만 담아도 되니 칸 이름을 나열하지 않는다 (#100) */}
      {hasRoom && (
        <p className={`m-0 text-body-caption text-fg-muted ${picked.length === 0 ? '' : 'mt-3'}`}>
          옷장에서 옷을 눌러 담아주세요
        </p>
      )}
      <div className="mt-8">
        <Button fullWidth disabled={!canCreate || isCreating} onClick={handleSave}>
          내 코디에 저장
        </Button>
      </div>
    </aside>
  )
}
