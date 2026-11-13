import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Stepper } from '../../../shared/ui/Stepper'
import { useToast } from '../../../shared/ui/toastContext'
import {
  addClosetClothes,
  addClosetOutfit,
  createRecommendation,
  removeClosetClothes,
  sendFeedback,
} from '../api'
import { firstPage, nextPage, PAGE_SIZE, type CandidatePage } from '../candidatePages'
import { INITIAL_ORDER } from '../order'
import {
  STEPS,
  type Feedback,
  type RecommendCategory,
  type RecommendConditions,
  type RecommendItem,
  type RecommendProfile,
  type StepCategory,
} from '../types'
import { CandidateCard } from './CandidateCard'
import { ScrollTopButton } from './ScrollTopButton'
import { CandidateDetail } from './CandidateDetail'
import { RecommendPending } from './RecommendPending'
import { StepCandidateCard } from './StepCandidateCard'
import { CompleteView } from './CompleteView'
import { OrderSelection } from './OrderSelection'
import { WeavingPanel } from './WeavingPanel'

const EMPTY_CONDITIONS: RecommendConditions = { situation: null, season: null, budget: null }

type Phase =
  | { name: 'condition' }
  | { name: 'single' }
  | { name: 'step'; index: number }
  | { name: 'complete' }

export type RecommendMode = 'single' | 'steps'

/**
 * 추천 흐름. 단계별은 순서 선택 → 상의와 하의, 선택한 경우 아우터 → 완성.
 * 단벌은 category=ALL 한 번. 카드는 담기만, 카드를 누르면 오른쪽 상세 패널에서 피드백 · 구매 — 홈 카드가 mode 를 state 로 넘긴다 (spec/03).
 * 단계별은 뒷 단계 요청에 앞 단계 선택을 selectedItems 로 누적한다 (#46).
 * 한 단계 후보는 최대 40개를 받아 8개씩 보여준다. 단계별 "다른 추천 보기" 는 API 를 다시 부르지 않는다 (#96). 단벌은 다시 부른다 (S15P31A104-157).
 */
export function RecommendEntry() {
  const navigate = useNavigate()
  const location = useLocation()
  const showToast = useToast()
  const routeState = useMemo(
    () =>
      location.state as {
        conditions?: RecommendConditions
        mode?: RecommendMode
      } | null,
    [location.state],
  )
  const mode: RecommendMode = routeState?.mode === 'single' ? 'single' : 'steps'
  const conditions: RecommendConditions = routeState?.conditions ?? EMPTY_CONDITIONS
  // 단벌은 순서 선택이 없다 — 바로 결과 화면으로.
  // mode 는 mount 때 한 번만 읽는다 — 모드 전환은 항상 홈 카드를 거쳐 새로 마운트된다.
  const [phase, setPhase] = useState<Phase>(
    mode === 'single' ? { name: 'single' } : { name: 'condition' },
  )
  const [order, setOrder] = useState(INITIAL_ORDER)
  const [selected, setSelected] = useState<Partial<Record<StepCategory, RecommendItem>>>({})
  const [items, setItems] = useState<RecommendItem[] | null>(null)
  const [shown, setShown] = useState<CandidatePage | null>(null)
  // 이번 단계에서 고른 옷. 오른쪽 패널에 바로 보이고, [이 ○○로 다음] 으로 확정한다 (Figma 06)
  const [picked, setPicked] = useState<RecommendItem | null>(null)
  /** 단벌: 점수순으로 지금까지 펼친 개수. 스크롤 끝에서 8개씩 는다 (S15P31A104-157) */
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  /** 단벌 "다른 추천 보기" 재호출 중 — 기존 카드는 남겨 둔다 */
  const [refreshing, setRefreshing] = useState(false)
  /** 다른 추천 보기로 새 목록을 받으면 목록 맨 위로 올린다 */
  const singleTopRef = useRef<HTMLElement>(null)
  const scrollTopAfterRefresh = useRef(false)
  /** 센티널에 넘길 콜백은 고정한다 — 렌더마다 바뀌면 observer 가 다시 붙으며 바로 교차를 알려 스크롤 없이 늘어난다 */
  const showMore = useCallback(() => setVisibleCount((n) => n + PAGE_SIZE), [])
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [feedbacks, setFeedbacks] = useState<Record<number, Feedback>>({})
  /**
   * 담은 옷: clothesId → 옷장 단품 id. 다시 누르면 이 id 로 뺀다.
   * 이미 옷장에 있던 옷(409)은 id 를 모르므로 null — 빼기는 옷장에서 한다
   */
  const [savedClothes, setSavedClothes] = useState<Record<number, number | null>>({})
  /** 담기 · 빼기 요청 중인 옷 (연타 막기) */
  const savingRef = useRef(new Set<number>())
  /** 단벌 상세 패널에 연 옷 */
  const [detail, setDetail] = useState<RecommendItem | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  // 추천에 쓰인 내 프로필 (응답 context). 완성 화면 "추천 기준" 칩
  const [profile, setProfile] = useState<RecommendProfile | null>(null)
  // 완성 화면에서 세트를 옷장에 담았는지 (409 포함). 담으면 버튼을 잠그고 [옷장으로 이동하기] 를 보여준다
  const [setSaved, setSetSaved] = useState(false)

  const stepIndex = phase.name === 'step' ? phase.index : -1
  const orderedSteps = [
    ...order
      .filter((item) => !item.removed)
      .map((item) => STEPS.find((step) => step.category === item.id)!),
  ]
  const step = stepIndex >= 0 ? orderedSteps[stepIndex] : null
  const selectedItems = orderedSteps
    .slice(0, Math.max(stepIndex, 0))
    .map((s) => selected[s.category]?.clothesId)
    .filter((id): id is number => id !== undefined)
  const fetchCategory: RecommendCategory | null =
    phase.name === 'single' ? 'ALL' : (step?.category ?? null)

  useEffect(() => {
    if (!fetchCategory) return
    const controller = new AbortController()
    createRecommendation(
      {
        category: fetchCategory,
        situation: conditions.situation ?? undefined,
        season: conditions.season ?? undefined,
        budget: conditions.budget ?? undefined,
        // 단벌(ALL)은 누적 선택이 없다 (spec/03)
        selectedItems: fetchCategory !== 'ALL' && selectedItems.length ? selectedItems : undefined,
      },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return
        setItems(result.items)
        setShown(firstPage(result.items))
        if (result.context?.profile) setProfile(result.context.profile)
        setVisibleCount(PAGE_SIZE)
        setRefreshing(false)
        setError('')
        if (scrollTopAfterRefresh.current) {
          scrollTopAfterRefresh.current = false
          singleTopRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setRefreshing(false)
        scrollTopAfterRefresh.current = false
        setError(
          err instanceof ApiError && err.status === 503
            ? '추천 서버가 잠시 바빠요. 잠시 후 다시 시도해주세요.'
            : getErrorMessage(err, '추천을 불러오지 못했어요.'),
        )
      })
    return () => controller.abort()
    // selectedItems 는 stepIndex · selected 에서 파생되고, 둘 다 phase 와 함께 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchCategory, attempt, conditions])

  if (phase.name === 'condition')
    return (
      <OrderSelection
        items={order}
        onChange={setOrder}
        onStart={() => setPhase({ name: 'step', index: 0 })}
      />
    )

  function resetResults() {
    setItems(null)
    setShown(null)
    setPicked(null)
    setError('')
  }

  function retry() {
    resetResults()
    setAttempt((n) => n + 1)
  }

  /** 단벌 "다른 추천 보기": RECOM-01 을 다시 불러 피드백이 반영된 새 40개로 바꾼다 (S15P31A104-157) */
  function refresh() {
    setRefreshing(true)
    scrollTopAfterRefresh.current = true
    setError('')
    setAttempt((n) => n + 1)
  }

  /** 단계별: 받아 둔 후보에서 아직 안 본 8개 (#96). API 호출 없음 → recommendations 행이 늘지 않는다 */
  function showOthers() {
    if (items && shown) setShown(nextPage(items, shown))
  }

  function goNext(index: number, next: Partial<Record<StepCategory, RecommendItem>>) {
    resetResults()
    setSelected(next)
    setPhase(
      index + 1 < orderedSteps.length ? { name: 'step', index: index + 1 } : { name: 'complete' },
    )
  }

  function restart() {
    resetResults()
    setSelected({})
    setSetSaved(false)
    setPhase({ name: 'condition' })
  }

  async function handleFeedback(clothesId: number, feedback: Feedback) {
    setFeedbacks((prev) => ({ ...prev, [clothesId]: feedback }))
    try {
      await sendFeedback(clothesId, feedback)
    } catch (err) {
      // 409 = 이미 보냈음 → 잠근 채로 둔다 (#54)
      if (err instanceof ApiError && err.status === 409) return
      setFeedbacks((prev) => {
        const rest = { ...prev }
        delete rest[clothesId]
        return rest
      })
      showToast({ message: getErrorMessage(err, '피드백을 보내지 못했어요.') })
    }
  }

  /** 단벌 [담기] / [✓ 담음] 토글. 담기 = CLOSET-02, 빼기 = CLOSET-04 */
  async function handleToggleSave(clothesId: number) {
    if (savingRef.current.has(clothesId)) return
    savingRef.current.add(clothesId)
    try {
      if (clothesId in savedClothes) await unsave(clothesId)
      else await save(clothesId)
    } finally {
      savingRef.current.delete(clothesId)
    }
  }

  async function save(clothesId: number) {
    let closetClothesId: number | null = null
    try {
      closetClothesId = await addClosetClothes(clothesId)
      showToast({
        message: '옷장에 담았어요',
        action: { label: '옷장 보기', onClick: () => navigate('/closet') },
      })
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409)) {
        showToast({ message: getErrorMessage(err, '옷장에 담지 못했어요.') })
        return
      }
    }
    setSavedClothes((prev) => ({ ...prev, [clothesId]: closetClothesId }))
  }

  async function unsave(clothesId: number) {
    const closetClothesId = savedClothes[clothesId]
    if (closetClothesId === null) {
      showToast({
        message: '원래 옷장에 있던 옷이에요. 빼려면 옷장에서 지워주세요',
        action: { label: '옷장 보기', onClick: () => navigate('/closet') },
      })
      return
    }
    try {
      await removeClosetClothes(closetClothesId)
    } catch (err) {
      // 404 = 이미 옷장에서 지워짐 → 뺀 것으로 본다
      if (!(err instanceof ApiError && err.status === 404)) {
        showToast({ message: getErrorMessage(err, '옷장에서 빼지 못했어요.') })
        return
      }
    }
    setSavedClothes((prev) => {
      const rest = { ...prev }
      delete rest[clothesId]
      return rest
    })
    showToast({ message: '옷장에서 뺐어요' })
  }

  /** CLOSET-03 · OUTFIT-01 의 슬롯 키 (top · bottom · outer) */
  function selectedSlots() {
    return Object.fromEntries(
      STEPS.filter((s) => selected[s.category]).map((s) => [
        s.category.toLowerCase(),
        selected[s.category]!.clothesId,
      ]),
    )
  }

  async function handleSaveOutfit() {
    if (setSaved) return
    const clothesIds = selectedSlots()
    setIsSaving(true)
    try {
      await addClosetOutfit(clothesIds)
      setSetSaved(true)
      showToast({ message: '세트와 구성 단품을 옷장에 담았어요' })
    } catch (err) {
      // 이미 담은 세트(409)도 옷장에 있으니 담긴 것으로 보여준다
      if (err instanceof ApiError && err.status === 409) {
        setSetSaved(true)
        showToast({ message: '이미 옷장에 있는 세트예요' })
        return
      }
      showToast({ message: getErrorMessage(err, '옷장에 담지 못했어요.') })
    } finally {
      setIsSaving(false)
    }
  }

  if (phase.name === 'complete')
    return (
      <CompleteView
        selected={selected}
        steps={orderedSteps}
        conditions={conditions}
        profile={profile}
        isSaving={isSaving}
        onSaveOutfit={handleSaveOutfit}
        saved={setSaved}
        onGoCloset={() => navigate('/closet')}
        onRestart={restart}
      />
    )

  // 단벌 첫 요청 대기: 로고 애니메이션 + 한 줄만 (Pending 시안). "다른 추천 보기" 재호출은 카드를 남겨 둔다
  if (phase.name === 'single' && !error && items === null) return <RecommendPending />

  if (phase.name === 'single')
    return (
      <section
        ref={singleTopRef}
        className="mx-auto flex w-full max-w-[1120px] scroll-mt-6 flex-col gap-8"
      >
        {/* 제목 왼쪽 · 버튼 오른쪽. 모바일은 제목 아래에 두 버튼을 반반 꽉 채운다
            (조건 바꾸기 = 테두리, 다른 추천 보기 = 검은 버튼) (QA) */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-heading-section text-fg">오늘의 단벌</h2>
            <p className="m-0 mt-1 text-body-small text-fg-muted">
              옷을 눌러 자세히 보고, 피드백을 남겨 주세요
            </p>
          </div>
          <div className="flex shrink-0 gap-2 *:flex-1 sm:*:flex-none">
            <Button
              variant="ghost"
              size="md"
              className="max-sm:border-line-strong max-sm:px-3"
              onClick={() => navigate('/home')}
            >
              홈에서 조건 바꾸기
            </Button>
            {items !== null && items.length > 0 && (
              <Button
                variant="secondary"
                size="md"
                className="max-sm:border-transparent max-sm:bg-inverse max-sm:px-3 max-sm:text-fg-inverse max-sm:not-disabled:hover:bg-primary-hover"
                disabled={refreshing}
                onClick={refresh}
              >
                {refreshing ? '찾는 중…' : '다른 추천 보기'}
              </Button>
            )}
          </div>
        </div>
        {error && (
          <div className="flex flex-col items-start gap-4">
            <p role="alert" className="text-body-small text-danger">
              {error}
            </p>
            <Button variant="secondary" size="md" onClick={items === null ? retry : refresh}>
              다시 시도
            </Button>
          </div>
        )}
        {items !== null && items.length === 0 && (
          <p role="status" className="text-body-small text-fg-muted">
            조건에 맞는 옷이 없어요. 홈에서 조건을 바꿔 다시 시도해보세요.
          </p>
        )}
        {items !== null && items.length > 0 && (
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-7 md:gap-y-12 p-0">
            {items.slice(0, visibleCount).map((item) => (
              <CandidateCard
                key={item.clothesId}
                item={item}
                feedback={feedbacks[item.clothesId]}
                isSaved={item.clothesId in savedClothes}
                onOpen={() => setDetail(item)}
                onToggleSave={() => handleToggleSave(item.clothesId)}
              />
            ))}
          </ul>
        )}
        {items !== null && visibleCount < items.length && (
          // 개수가 바뀔 때만 새로 붙여, 펼친 뒤에도 끝이 보이면 이어서 채운다
          <LoadMore key={visibleCount} onVisible={showMore} />
        )}
        <CandidateDetail
          item={detail}
          feedback={detail ? feedbacks[detail.clothesId] : undefined}
          isSaved={detail !== null && detail.clothesId in savedClothes}
          onClose={() => setDetail(null)}
          onFeedback={(feedback) => detail && handleFeedback(detail.clothesId, feedback)}
          onToggleSave={() => detail && handleToggleSave(detail.clothesId)}
        />
        <ScrollTopButton />
      </section>
    )

  const current = step!
  const index = stepIndex
  const previous = index > 0 ? orderedSteps[index - 1] : null
  const previousItem = previous ? selected[previous.category] : undefined
  const goBack = () => {
    if (index === 0) {
      resetResults()
      setSelected({})
      setPhase({ name: 'condition' })
      return
    }
    const rest = { ...selected }
    delete rest[orderedSteps[index - 1].category]
    resetResults()
    setSelected(rest)
    setPhase({ name: 'step', index: index - 1 })
  }
  const confirmPick = () => {
    if (picked) goNext(index, { ...selected, [current.category]: picked })
  }
  return (
    // 왼쪽 후보 · 오른쪽 엮는 중인 세트 (Figma 06). 좁은 화면에서는 세트가 후보 아래로 가고, 다음 버튼은 화면 아래에 고정
    <section className="weave-layout mx-auto grid w-full max-w-[1328px] gap-8">
      <div className="weave-main flex min-w-0 flex-col gap-6">
        <Stepper
          steps={orderedSteps.map((item) => item.label)}
          current={index + 1}
          aria-label="추천 진행"
        />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="m-0 text-heading-page text-fg max-md:text-heading-panel">
              {previous && previousItem
                ? `고른 ${previous.label}에 어울리는 ${current.label}`
                : `${current.label}를 골라주세요`}
              {!current.required && (
                <span className="ml-2 text-body-small text-fg-muted">선택 단계</span>
              )}
            </h1>
            {/* 받아 둔 후보 수(최대 40)는 보여주지 않는다 — 사용자에겐 8개씩 새로 추천받는 경험 (#96) */}
            {previousItem && items !== null && items.length > 0 && (
              <p className="m-0 mt-3 text-body-default text-fg-muted">
                {previousItem.name}와(과) 어울리는 후보예요
              </p>
            )}
          </div>
          {items !== null && items.length > PAGE_SIZE && (
            <Button variant="secondary" size="md" onClick={showOthers}>
              다른 추천 보기
            </Button>
          )}
        </div>
        <div className="border-0 border-t border-solid border-line-strong pt-6">
          {error && (
            <div className="flex flex-col items-start gap-4">
              <p role="alert" className="text-body-small text-danger">
                {error}
              </p>
              <Button variant="secondary" size="md" onClick={retry}>
                다시 시도
              </Button>
            </div>
          )}
          {!error && items === null && (
            <p role="status" className="text-body-small text-fg-muted">
              어울리는 {current.label}를 찾고 있어요.
            </p>
          )}
          {items !== null && items.length === 0 && (
            <div className="flex flex-col items-start gap-4">
              <p role="status" className="text-body-small text-fg-muted">
                조건에 맞는 옷이 없어요. 조건을 바꿔 다시 시도해보세요.
              </p>
              <Button variant="secondary" size="md" onClick={restart}>
                순서 바꾸기
              </Button>
              <Button variant="ghost" size="md" onClick={() => navigate('/home')}>
                홈에서 조건 바꾸기
              </Button>
            </div>
          )}
          {shown !== null && shown.page.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-2 gap-6 p-0 md:grid-cols-4">
              {shown.page.map((item) => (
                <StepCandidateCard
                  key={item.clothesId}
                  item={item}
                  selected={picked?.clothesId === item.clothesId}
                  onSelect={() =>
                    setPicked((prev) => (prev?.clothesId === item.clothesId ? null : item))
                  }
                />
              ))}
            </ul>
          )}
        </div>
        {/* 모바일: 고른 옷과 다음 버튼을 화면 아래에 고정한다 (큰 화면은 오른쪽 패널) */}
        {picked && (
          <div className="sticky bottom-0 z-10 -mx-(--main-gutter) flex items-center gap-3 border-0 border-t border-solid border-line-strong bg-page px-(--main-gutter) py-3 lg:hidden">
            <p className="m-0 min-w-0 flex-1 truncate text-body-small text-fg">
              <span className="font-mono text-label-mono-small uppercase text-fg-accent">
                {current.label}
              </span>{' '}
              {picked.name}
            </p>
            <Button size="md" onClick={confirmPick}>
              {index === orderedSteps.length - 1 ? '완성 →' : '다음 →'}
            </Button>
          </div>
        )}
      </div>
      <div className="weave-panel">
        <WeavingPanel
          steps={orderedSteps}
          index={index}
          selected={selected}
          picked={picked}
          onUnpick={() => setPicked(null)}
          onNext={confirmPick}
          onSkip={current.required ? undefined : () => goNext(index, selected)}
          onBack={goBack}
        />
      </div>
    </section>
  )
}

/** 목록 끝 센티널. 화면에 들어오면 다음 8개를 펼친다 (단벌 무한 스크롤) */
function LoadMore({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) onVisible()
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [onVisible])
  return <div ref={ref} aria-hidden className="h-px" />
}
