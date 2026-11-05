import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { useToast } from '../../../shared/ui/toastContext'
import { cn } from '../../../shared/utils/cn'
import { createOutfit, deleteOutfit, getOutfits } from '../api'
import {
  SLOT_LABELS,
  SLOT_ORDER,
  type ClothesSummary,
  type CodyDraft,
  type OutfitResponse,
  type Slot,
} from '../types'

type Props = {
  draft: CodyDraft
  onRemoveSlot: (slot: Slot) => void
  /** 코디 생성 성공 후 조합을 비운다 */
  onReset: () => void
}

function SlotThumb({ clothes }: { clothes: ClothesSummary }) {
  if (!clothes.imageUrl) return <div aria-hidden className="aspect-4/5 w-14 bg-placeholder" />
  return (
    <img src={clothes.imageUrl} alt={clothes.name ?? ''} className="aspect-4/5 w-14 object-cover" />
  )
}

/**
 * 내 코디 패널 (spec/04 · OUTFIT-01/02). 왼쪽 옷장에서 고른 옷을 슬롯별로 조합해 생성하고,
 * 만든 코디 목록을 보여 준다. 착장은 코디만 입을 수 있다 (#36)
 */
export function CodyPanel({ draft, onRemoveSlot, onReset }: Props) {
  const showToast = useToast()
  const [outfits, setOutfits] = useState<OutfitResponse[] | null>(null)
  const [listError, setListError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [isCreating, setIsCreating] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<number | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getOutfits(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setOutfits(items)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted)
          setListError(getErrorMessage(err, '코디를 불러오지 못했어요.'))
      })
    return () => controller.abort()
  }, [attempt])

  const pickedSlots = SLOT_ORDER.filter((slot) => draft.slots[slot])
  // 상의 · 하의 중 하나만 있어도 생성 — #32(둘 다 필수) 완화. OUTFIT-01 명세 · BE 동기화 필요
  const canCreate = Boolean(draft.slots.top || draft.slots.bottom)

  async function handleCreate() {
    setIsCreating(true)
    try {
      // 세트를 그대로 담고 안 바꿨으면 유래를 기록한다 (#76)
      await createOutfit(
        draft.fromSetId !== null
          ? { closetOutfitId: draft.fromSetId }
          : {
              clothesList: Object.fromEntries(
                pickedSlots.map((slot) => [slot, draft.slots[slot]!.clothesId]),
              ),
            },
      )
      showToast({ message: '코디를 만들었어요' })
      onReset()
      setListError('')
      setAttempt((count) => count + 1)
    } catch (err) {
      showToast({ message: getErrorMessage(err, '코디를 만들지 못했어요.') })
    } finally {
      setIsCreating(false)
    }
  }

  async function handleDelete() {
    if (pendingDelete === null) return
    setIsDeleting(true)
    try {
      await deleteOutfit(pendingDelete)
    } catch (err) {
      // 404 = 이미 지워진 것으로 보고 목록에서만 뺀다 (outfit-create.md)
      if (!(err instanceof ApiError && err.status === 404)) {
        showToast({ message: getErrorMessage(err, '코디를 삭제하지 못했어요.') })
        setIsDeleting(false)
        return
      }
    }
    setOutfits((prev) => prev?.filter((outfit) => outfit.outfitId !== pendingDelete) ?? prev)
    showToast({ message: '코디를 삭제했어요' })
    setIsDeleting(false)
    setPendingDelete(null)
  }

  return (
    <aside aria-label="내 코디" className="flex flex-col gap-6">
      <h2 className="text-heading-section text-fg">내 코디</h2>
      <div className="flex flex-col gap-3 border border-line p-4">
        {pickedSlots.length === 0 && (
          <p className="text-body-small text-fg-muted">
            왼쪽 옷장에서 옷을 고르면 여기에 담겨요. 상의나 하의 중 하나는 있어야 해요.
          </p>
        )}
        {pickedSlots.map((slot) => {
          const clothes = draft.slots[slot]!
          return (
            <div
              key={slot}
              className={cn('flex items-center gap-3', !clothes.available && 'opacity-30')}
            >
              <SlotThumb clothes={clothes} />
              <div className="min-w-0 flex-1">
                <p className="text-body-caption text-fg-muted">{SLOT_LABELS[slot]}</p>
                <p className="truncate text-body-small text-fg">
                  {clothes.available ? clothes.name : '판매 종료'}
                </p>
              </div>
              <Button
                variant="ghost"
                size="md"
                aria-label={`${SLOT_LABELS[slot]} 빼기`}
                onClick={() => onRemoveSlot(slot)}
                className="h-8 px-2 text-body-caption"
              >
                빼기
              </Button>
            </div>
          )
        })}
        <Button fullWidth size="md" disabled={!canCreate || isCreating} onClick={handleCreate}>
          코디 생성하기
        </Button>
      </div>
      {listError && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-body-small text-danger">
            {listError}
          </p>
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              setListError('')
              setAttempt((count) => count + 1)
            }}
          >
            다시 시도
          </Button>
        </div>
      )}
      {!listError && outfits === null && (
        <p role="status" className="text-body-small text-fg-muted">
          코디를 불러오고 있어요.
        </p>
      )}
      {outfits !== null && outfits.length === 0 && (
        <p role="status" className="text-body-small text-fg-muted">
          아직 만든 코디가 없어요.
        </p>
      )}
      {outfits !== null && outfits.length > 0 && (
        // 길어지면 패널 안에서만 스크롤 — 페이지 전체가 늘어나지 않게 한다
        <ul className="m-0 flex max-h-120 list-none flex-col gap-4 overflow-y-auto p-0">
          {outfits.map((outfit) => (
            <li key={outfit.outfitId} className="border border-line p-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-label-mono-small uppercase text-fg-accent">
                  Outfit {outfit.outfitId}
                  {outfit.closetOutfitId !== null && (
                    <span className="ml-2 text-fg-muted">· 세트에서</span>
                  )}
                </p>
                <Button
                  variant="ghost"
                  size="md"
                  aria-label={`코디 ${outfit.outfitId} 삭제`}
                  onClick={() => setPendingDelete(outfit.outfitId)}
                  className="h-8 px-2 text-body-caption"
                >
                  삭제
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {SLOT_ORDER.filter((slot) => outfit.clothesList[slot]).map((slot) => {
                  const clothes = outfit.clothesList[slot]!
                  return (
                    <figure
                      key={slot}
                      className={cn('m-0 flex flex-col gap-1', !clothes.available && 'opacity-30')}
                    >
                      <SlotThumb clothes={clothes} />
                      <figcaption className="text-body-caption text-fg-muted">
                        {SLOT_LABELS[slot]}
                      </figcaption>
                    </figure>
                  )
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link to="/try-on" className="no-underline">
        <Button variant="secondary" size="md" fullWidth>
          실시간 착장 보러가기
        </Button>
      </Link>
      <Dialog
        open={pendingDelete !== null}
        onClose={() => {
          if (!isDeleting) setPendingDelete(null)
        }}
        title="코디를 삭제할까요?"
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              disabled={isDeleting}
              onClick={() => setPendingDelete(null)}
            >
              취소
            </Button>
            <Button size="md" disabled={isDeleting} onClick={handleDelete}>
              삭제
            </Button>
          </>
        }
      >
        옷장의 단벌과 세트는 그대로 남아요.
      </Dialog>
    </aside>
  )
}
