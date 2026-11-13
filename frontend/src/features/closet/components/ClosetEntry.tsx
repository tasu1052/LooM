import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { Dialog } from '../../../shared/ui/Dialog'
import { Tab, TabList } from '../../../shared/ui/Tab'
import { useToast } from '../../../shared/ui/toastContext'
import { deleteClosetClothes, deleteClosetOutfit, getClosetItems } from '../api'
import { useCloset } from '../hooks/useCloset'
import {
  CATEGORY_CHIPS,
  CLOSET_TABS,
  closetItemKey,
  EMPTY_DRAFT,
  slotOfCategory,
  type ClosetItem,
  type ClothesSummary,
  type CodyDraft,
  type Slot,
} from '../types'
import { ClosetCard } from './ClosetCard'
import { CodyPanel } from './CodyPanel'

/**
 * 나의 옷장 (spec/04 · Figma 07). 왼쪽은 단벌 · 세트 서브탭 목록, 오른쪽은 내 코디 엮기 패널 —
 * 옷장에서 고른 옷을 슬롯별로 조합해 코디를 만든다 (OUTFIT-01). 만든 코디는 "내 코디" 탭(/outfits).
 * 단벌 · 세트 삭제는 서로 연쇄 없음 (#60) — 확인 문구로 알려 준다.
 */
export function ClosetEntry() {
  const showToast = useToast()
  const { filter, changeFilter, page, totalPages, goToPage, items, error, isFetching, refetch } =
    useCloset()
  const [draft, setDraft] = useState<CodyDraft>(EMPTY_DRAFT)
  const [pendingDelete, setPendingDelete] = useState<ClosetItem | null>(null)
  const [confirmAll, setConfirmAll] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  /** 편집 모드 — 카드마다 삭제 × 를 보여 준다 */
  const [editing, setEditing] = useState(false)

  /**
   * 단벌 클릭 → 카테고리에 맞는 슬롯에 담는다 (슬롯당 1개, #32).
   * 세트를 담은 동안은 무시 — 세트 구성 옷은 옷장 단벌이 아니라 일부만 남기면 저장이 400 (S15P31A104-181)
   */
  function pickClothes(clothes: ClothesSummary) {
    const slot = slotOfCategory(clothes.category)
    if (!slot) {
      showToast({ message: '코디 슬롯을 알 수 없는 옷이에요.' })
      return
    }
    setDraft((prev) => {
      if (prev.fromSetId !== null) return prev
      const slots = { ...prev.slots }
      if (slots[slot]?.clothesId === clothes.clothesId) delete slots[slot]
      else slots[slot] = clothes
      return { slots, fromSetId: null }
    })
  }

  /** 세트 클릭 → 구성 그대로 담고 유래를 기억한다 (#76) */
  function pickSet(item: ClosetItem) {
    setDraft((prev) =>
      prev.fromSetId === item.closetEntryId
        ? EMPTY_DRAFT
        : { slots: { ...item.clothesList }, fromSetId: item.closetEntryId },
    )
  }

  function removeSlot(slot: Slot) {
    setDraft((prev) => {
      const slots = { ...prev.slots }
      delete slots[slot]
      return { slots, fromSetId: null }
    })
  }

  /** 옷장에서 지운 것은 내 코디 엮기에서도 뺀다 (S15P31A104-179, CLO-TC-05/06) */
  function dropFromDraft(item: ClosetItem) {
    setDraft((prev) => {
      if (item.type === 'SET') return prev.fromSetId === item.closetEntryId ? EMPTY_DRAFT : prev
      const slots = { ...prev.slots }
      const hit = (Object.keys(slots) as Slot[]).filter(
        (slot) => slots[slot]?.clothesId === item.clothes?.clothesId,
      )
      if (hit.length === 0) return prev
      for (const slot of hit) delete slots[slot]
      return { slots, fromSetId: null }
    })
  }

  async function handleDelete() {
    if (!pendingDelete) return
    setIsDeleting(true)
    try {
      if (pendingDelete.type === 'SINGLE') await deleteClosetClothes(pendingDelete.closetEntryId)
      else await deleteClosetOutfit(pendingDelete.closetEntryId)
    } catch (err) {
      // 404 = 이미 지워진 것으로 보고 목록에서만 뺀다 (closet-clothes.md)
      if (!(err instanceof ApiError && err.status === 404)) {
        showToast({ message: getErrorMessage(err, '삭제하지 못했어요.') })
        setIsDeleting(false)
        return
      }
    }
    dropFromDraft(pendingDelete)
    refetch()
    showToast({ message: '옷장에서 삭제했어요' })
    setIsDeleting(false)
    setPendingDelete(null)
  }

  async function handleDeleteAll() {
    setIsDeleting(true)
    try {
      const first = await getClosetItems({ type: filter.type, page: 0 })
      const allItems = [...first.items]
      for (let index = 1; index < first.totalPages; index++) {
        const result = await getClosetItems({ type: filter.type, page: index })
        allItems.push(...result.items)
      }
      let failed = 0
      for (const item of allItems) {
        try {
          if (item.type === 'SINGLE') await deleteClosetClothes(item.closetEntryId)
          else await deleteClosetOutfit(item.closetEntryId)
        } catch (err) {
          if (!(err instanceof ApiError && err.status === 404)) {
            failed++
            continue
          }
        }
        dropFromDraft(item)
      }
      showToast({ message: failed ? `${failed}개 항목을 삭제하지 못했어요.` : '전체 삭제했어요' })
    } catch (err) {
      showToast({ message: getErrorMessage(err, '삭제할 목록을 불러오지 못했어요.') })
    } finally {
      refetch()
      setIsDeleting(false)
      setConfirmAll(false)
    }
  }

  const isFirstLoading = items === null && !error

  /** 지금 내 코디 엮기에 담긴 카드인가 — 인디고 테두리 + IN OUTFIT */
  function isInOutfit(item: ClosetItem) {
    if (item.type === 'SET') return draft.fromSetId === item.closetEntryId
    const id = item.clothes?.clothesId
    return id !== undefined && Object.values(draft.slots).some((c) => c?.clothesId === id)
  }

  return (
    // 왼쪽 목록 · 오른쪽 380px 패널 (단계별 추천과 같은 weave 배치, Figma 07)
    <section className="weave-layout mx-auto grid w-full max-w-[1328px] gap-10">
      <div className="weave-main flex min-w-0 flex-col gap-6">
        <div className="flex items-end justify-between gap-4">
          <TabList aria-label="옷장 보기">
            {CLOSET_TABS.map((tab) => (
              <Tab
                key={tab.value}
                size="sm"
                active={filter.type === tab.value}
                aria-controls="closet-items"
                onClick={() => changeFilter({ ...filter, type: tab.value })}
              >
                {tab.label}
              </Tab>
            ))}
          </TabList>
          {/* 편집은 탭 줄 오른쪽, 카테고리 칩은 아래 줄 — 좁은 화면에서 칩 줄이 꺾이지 않게 (S15P31A104-179) */}
          <div className="flex items-center gap-3">
            {editing && (
              <Button
                variant="secondary"
                size="md"
                className="h-8 px-4 text-body-caption"
                disabled={isFetching || isDeleting}
                onClick={() => setConfirmAll(true)}
              >
                전체 삭제
              </Button>
            )}
            {/* 편집 중엔 카드를 눌러도 담기지 않는다 */}
            <Chip selected={editing} onClick={() => setEditing((on) => !on)}>
              {editing ? '완료' : '편집'}
            </Chip>
          </div>
        </div>
        {filter.type === 'SINGLE' && (
          <div role="group" aria-label="카테고리 필터" className="-mt-2 flex flex-wrap gap-2">
            {CATEGORY_CHIPS.map((chip) => (
              <Chip
                key={chip.label}
                selected={filter.category === chip.value}
                onClick={() => changeFilter({ ...filter, category: chip.value })}
              >
                {chip.label}
              </Chip>
            ))}
          </div>
        )}
        <div id="closet-items" role="tabpanel" className="flex flex-col gap-6">
          {error && (
            <div className="flex flex-col items-start gap-4">
              <p role="alert" className="text-body-small text-danger">
                {error}
              </p>
              <Button variant="secondary" size="md" onClick={refetch}>
                다시 시도
              </Button>
            </div>
          )}
          {isFirstLoading && (
            <p role="status" className="text-body-small text-fg-muted">
              옷장을 불러오고 있어요.
            </p>
          )}
          {items !== null && items.length === 0 && (
            <p role="status" className="text-body-small text-fg-muted">
              {filter.type === 'SET'
                ? '담은 세트가 없어요. 추천 완성 화면에서 세트를 담아보세요.'
                : '옷장이 비어 있어요. 추천에서 마음에 드는 옷을 담아보세요.'}{' '}
              <Link to="/recommend" className="text-ui-link text-fg">
                추천 받으러 가기
              </Link>
            </p>
          )}
          {items !== null && items.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-6.5 p-0 md:grid-cols-3 xl:grid-cols-4">
              {items.map((item) => (
                <ClosetCard
                  key={closetItemKey(item)}
                  item={item}
                  inOutfit={isInOutfit(item)}
                  editing={editing}
                  onPick={() =>
                    item.type === 'SINGLE' && item.clothes
                      ? pickClothes(item.clothes)
                      : pickSet(item)
                  }
                  onDelete={() => setPendingDelete(item)}
                />
              ))}
            </ul>
          )}
          {totalPages > 1 && (
            <nav aria-label="옷장 페이지" className="flex items-center justify-center gap-2">
              <Button
                variant="ghost"
                size="md"
                disabled={isFetching || page === 0}
                onClick={() => goToPage(page - 1)}
                className="h-8 px-2 text-body-caption"
              >
                이전
              </Button>
              {Array.from({ length: totalPages }, (_, index) => (
                <Button
                  key={index}
                  variant={index === page ? 'primary' : 'ghost'}
                  size="md"
                  aria-current={index === page ? 'page' : undefined}
                  disabled={isFetching}
                  onClick={() => goToPage(index)}
                  className="h-8 px-3 text-body-caption"
                >
                  {index + 1}
                </Button>
              ))}
              <Button
                variant="ghost"
                size="md"
                disabled={isFetching || page >= totalPages - 1}
                onClick={() => goToPage(page + 1)}
                className="h-8 px-2 text-body-caption"
              >
                다음
              </Button>
            </nav>
          )}
        </div>
      </div>
      <div className="weave-panel closet-panel">
        <CodyPanel draft={draft} onRemoveSlot={removeSlot} onReset={() => setDraft(EMPTY_DRAFT)} />
      </div>
      <Dialog
        open={confirmAll}
        onClose={() => !isDeleting && setConfirmAll(false)}
        title={`${filter.type === 'SET' ? '세트' : '단벌'}을 전체 삭제할까요?`}
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              disabled={isDeleting}
              onClick={() => setConfirmAll(false)}
            >
              취소
            </Button>
            <Button size="md" disabled={isDeleting} onClick={handleDeleteAll}>
              전체 삭제
            </Button>
          </>
        }
      >
        {filter.type === 'SET'
          ? '모든 페이지의 세트를 삭제해요. 구성 단벌과 코디는 남아요.'
          : '카테고리와 관계없이 모든 페이지의 단벌을 삭제해요. 세트와 코디는 남아요.'}
      </Dialog>
      <Dialog
        open={pendingDelete !== null}
        onClose={() => {
          if (!isDeleting) setPendingDelete(null)
        }}
        title={pendingDelete?.type === 'SET' ? '세트를 삭제할까요?' : '단벌을 삭제할까요?'}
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
        {pendingDelete?.type === 'SET'
          ? '구성 단벌은 옷장에 남아요.'
          : '이 단벌로 만든 세트와 코디는 그대로 남아요.'}
      </Dialog>
    </section>
  )
}
