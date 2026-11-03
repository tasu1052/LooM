import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { Tab, TabList } from '../../../shared/ui/Tab'
import { useToast } from '../../../shared/ui/toastContext'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import { createOutfit, listClosetSets, listClosetSingles } from '../api'
import { SLOTS, type ClosetItem, type ClothesSummary, type Slot } from '../types'
import { ClothesStack } from './ClothesStack'

type Mode = 'slots' | 'set'

/** OUTFIT-01 코디 만들기. 슬롯별 옷장 단벌 선택 또는 세트 그대로. 후보는 내 옷장만 (spec/04) */
export function OutfitBuilder() {
  const navigate = useNavigate()
  const showToast = useToast()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>(params.has('closetOutfitId') ? 'set' : 'slots')
  const [activeSlot, setActiveSlot] = useState<Slot>('top')
  const [picked, setPicked] = useState<Partial<Record<Slot, ClothesSummary>>>({})
  const [candidates, setCandidates] = useState<Record<string, ClosetItem[] | undefined>>({})
  const [sets, setSets] = useState<ClosetItem[] | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const active = SLOTS.find((s) => s.slot === activeSlot)!
  const activeCandidates = candidates[active.category]
  const canSave = Boolean(picked.top && picked.bottom)

  useEffect(() => {
    if (mode !== 'slots' || candidates[active.category]) return
    const controller = new AbortController()
    listClosetSingles(active.category, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted)
          setCandidates((prev) => ({ ...prev, [active.category]: page.items }))
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, '옷장을 불러오지 못했어요.'))
      })
    return () => controller.abort()
  }, [mode, active.category, candidates])

  useEffect(() => {
    if (mode !== 'set' || sets !== null) return
    const controller = new AbortController()
    listClosetSets(controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setSets(page.items)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, '옷장을 불러오지 못했어요.'))
      })
    return () => controller.abort()
  }, [mode, sets])

  async function save(body: Parameters<typeof createOutfit>[0]) {
    setSaving(true)
    try {
      const outfitId = await createOutfit(body)
      showToast({ message: '코디를 만들었어요' })
      navigate(`/outfits/${outfitId}`, { replace: true })
    } catch (err) {
      setSaving(false)
      const message =
        err instanceof ApiError && err.status === 400
          ? '옷장에 없는 단벌이 있어요. 다시 골라주세요.'
          : err instanceof ApiError && err.status === 404
            ? '없거나 지워진 세트예요.'
            : getErrorMessage(err, '코디를 만들지 못했어요.')
      showToast({ message })
    }
  }

  function toggle(slot: Slot, item: ClothesSummary) {
    setPicked((prev) => {
      const next = { ...prev }
      if (next[slot]?.clothesId === item.clothesId) delete next[slot]
      else next[slot] = item
      return next
    })
  }

  return (
    <section className="flex flex-col gap-8">
      <TabList aria-label="코디 만들기 방식">
        <Tab active={mode === 'slots'} onClick={() => setMode('slots')}>
          단벌 조합
        </Tab>
        <Tab active={mode === 'set'} onClick={() => setMode('set')}>
          세트 그대로
        </Tab>
      </TabList>
      {error && (
        <p role="alert" className="text-body-small text-danger">
          {error}
        </p>
      )}
      {mode === 'slots' && (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <ClothesStack clothesList={picked} showEmpty />
            <Button
              disabled={!canSave || saving}
              onClick={() => save({ clothesList: ids(picked) })}
            >
              코디 저장
            </Button>
            <p className="text-body-small text-fg-muted">
              상의 · 하의는 필수, 나머지는 선택이에요.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="슬롯">
              {SLOTS.map(({ slot, label, required }) => (
                <Chip
                  key={slot}
                  selected={slot === activeSlot}
                  onClick={() => setActiveSlot(slot)}
                  className={cn(picked[slot] && 'border-accent')}
                >
                  {label}
                  {required ? ' *' : ''}
                  {picked[slot] ? ' ✓' : ''}
                </Chip>
              ))}
            </div>
            {activeCandidates === undefined && !error && (
              <p role="status" className="text-body-small text-fg-muted">
                옷장에서 {active.label}를 찾고 있어요.
              </p>
            )}
            {activeCandidates !== undefined && activeCandidates.length === 0 && (
              <p role="status" className="text-body-small text-fg-muted">
                옷장에 {active.label} 단벌이 없어요. 추천에서 먼저 담아주세요.
              </p>
            )}
            {activeCandidates !== undefined && activeCandidates.length > 0 && (
              <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-4">
                {activeCandidates.map((entry) => {
                  const c = entry.clothes!
                  const selected = picked[active.slot]?.clothesId === c.clothesId
                  return (
                    <li key={entry.closetEntryId}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${c.name ?? c.clothesId} ${active.label}로 선택`}
                        disabled={!c.available}
                        onClick={() => toggle(active.slot, c)}
                        className={cn(
                          'block w-full border-0 bg-transparent p-0 text-left enabled:cursor-pointer disabled:opacity-30',
                          selected && 'outline-2 outline-offset-5 outline-accent',
                        )}
                      >
                        {c.imageUrl ? (
                          <img src={c.imageUrl} alt="" className="aspect-4/5 w-full object-cover" />
                        ) : (
                          <div aria-hidden className="aspect-4/5 w-full bg-placeholder" />
                        )}
                        <p className="mt-2 truncate text-ui-item-name text-fg">{c.name}</p>
                        <p className="text-body-small text-fg-secondary">
                          {c.available ? formatPrice(c.price ?? '') : '판매 종료'}
                        </p>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
      {mode === 'set' && sets === null && !error && (
        <p role="status" className="text-body-small text-fg-muted">
          옷장의 세트를 찾고 있어요.
        </p>
      )}
      {mode === 'set' && sets !== null && sets.length === 0 && (
        <p role="status" className="text-body-small text-fg-muted">
          담아둔 세트가 없어요. 추천 완성 화면에서 세트를 담아주세요.
        </p>
      )}
      {mode === 'set' && sets !== null && sets.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
          {sets.map((set) => (
            <li key={set.closetEntryId} className="flex flex-col gap-4 border border-line p-4">
              <p className="font-mono text-label-mono uppercase text-fg-muted">
                Set {set.closetEntryId}
              </p>
              <ClothesStack clothesList={set.clothesList ?? {}} />
              <Button
                variant="secondary"
                size="md"
                disabled={saving}
                aria-label={`세트 ${set.closetEntryId}로 코디 만들기`}
                onClick={() => save({ closetOutfitId: set.closetEntryId })}
              >
                이 세트로 만들기
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ids(picked: Partial<Record<Slot, ClothesSummary>>) {
  return Object.fromEntries(
    Object.entries(picked).map(([slot, c]) => [slot, c.clothesId]),
  ) as Partial<Record<Slot, number>>
}
