import { useState } from 'react'
import { Logo } from '../../../shared/ui/Logo'
import { Button } from '../../../shared/ui/Button'
import {
  canCompletePhotoSelection,
  createPhotoSelection,
  nextPhotoPage,
  PHOTO_SELECTION_PAGES,
  PHOTOS_PER_PAGE,
  previousPhotoPage,
  selectedClothesIds,
  togglePhoto,
  type PhotoSelection,
} from '../model/photoSelection'

type Props = {
  initialSelection?: PhotoSelection
  onSelectionChange?: (selection: PhotoSelection) => void
  onBack?: () => void
  onComplete?: () => void
}

export function PhotoSelectionPreview({
  initialSelection,
  onSelectionChange,
  onBack,
  onComplete,
}: Props) {
  const [selection, setSelection] = useState(() => initialSelection ?? createPhotoSelection())
  const [complete, setComplete] = useState(false)
  const selected = selection.selectedByPage[selection.page]
  const total = selectedClothesIds(selection).length

  function updateSelection(next: PhotoSelection) {
    setSelection(next)
    onSelectionChange?.(next)
  }

  function continueSelection() {
    if (selection.page === PHOTO_SELECTION_PAGES - 1) {
      if (canCompletePhotoSelection(selection)) {
        if (onComplete) onComplete()
        else setComplete(true)
      }
      return
    }
    updateSelection(nextPhotoPage(selection))
  }

  return (
    <div className="grid min-h-svh bg-page text-fg lg:grid-cols-[25%_minmax(0,1fr)]">
      <aside className="hidden border-r border-line-strong p-10 lg:flex lg:flex-col lg:gap-7">
        <Logo />
        <div className="grid gap-3 border-b border-line-subtle pb-7">
          <p className="font-mono text-label-mono uppercase text-fg-muted">Step 01 / 03</p>
          <div className="h-0.5 bg-line-subtle">
            <div className="h-full w-1/3 bg-accent" />
          </div>
          <div className="flex justify-between text-body-micro text-fg-muted">
            <span className="font-semibold text-fg">스타일</span>
            <span>체형 · 핏</span>
            <span>퍼스널 컬러</span>
          </div>
        </div>
        <div className="grid gap-3">
          <h2 className="text-title-default">내 취향</h2>
          <p className="text-body-small text-fg-muted">마음에 드는 옷을 골라주세요.</p>
          <p className="text-body-small">지금까지 {total}개 선택</p>
        </div>
      </aside>

      <main className="mx-auto flex min-h-svh w-full max-w-6xl flex-col px-4 pt-5 pb-5 sm:px-8 lg:px-14 lg:pt-12 lg:pb-10">
        <div className="mb-4 flex items-center justify-between lg:hidden">
          <Logo />
          <span className="font-mono text-label-mono text-fg-muted">STEP 01 / 03</span>
        </div>
        <header className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-label-mono uppercase text-fg-accent">Style</p>
            <h1 className="mt-2 text-2xl font-semibold leading-tight text-fg sm:text-heading-page">
              선호하는 스타일을 골라주세요
            </h1>
            <p className="mt-2 text-body-small text-fg-muted">
              마음에 드는 옷을 한 개 이상 골라주세요.
            </p>
          </div>
          <p
            aria-label={`선택 화면 ${selection.page + 1} / ${PHOTO_SELECTION_PAGES}`}
            className="shrink-0 font-mono text-body-small text-fg-muted"
          >
            <span className="text-title-default text-fg">{selection.page + 1}</span> /{' '}
            {PHOTO_SELECTION_PAGES}
          </p>
        </header>

        <div
          role="group"
          aria-label={`${selection.page + 1}번째 옷 선택`}
          className="mt-5 grid grid-cols-3 gap-1 lg:mt-8"
        >
          {Array.from({ length: PHOTOS_PER_PAGE }, (_, index) => {
            const id = selection.page * PHOTOS_PER_PAGE + index + 1
            const checked = selected.includes(id)
            return (
              <button
                key={id}
                type="button"
                aria-label={`옷 ${String(id).padStart(2, '0')}`}
                aria-pressed={checked}
                onClick={() => {
                  updateSelection(togglePhoto(selection, id))
                  setComplete(false)
                }}
                className={`relative h-[min(14svh,180px)] w-full min-w-0 border-0 bg-sunken text-left transition-colors lg:h-[min(16svh,208px)] ${checked ? 'outline-2 outline-accent -outline-offset-2' : 'hover:outline hover:-outline-offset-1 hover:outline-line-strong'}`}
              >
                <span className="absolute top-2 left-2 font-mono text-label-mono text-fg-muted">
                  {String(id).padStart(2, '0')}
                </span>
                {checked && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center bg-accent text-xs text-white"
                  >
                    ✓
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <footer className="mt-auto flex items-center justify-between gap-3 pt-5">
          <Button
            variant="ghost"
            size="md"
            disabled={selection.page === 0 && !onBack}
            onClick={() => {
              if (selection.page === 0) onBack?.()
              else updateSelection(previousPhotoPage(selection))
              setComplete(false)
            }}
          >
            이전
          </Button>
          <p aria-live="polite" className="text-body-small text-fg-muted">
            {complete ? '5개 화면 선택 완료' : `${selected.length}개 선택`}
          </p>
          <Button size="md" disabled={selected.length === 0} onClick={continueSelection}>
            {selection.page === 4 ? '선택 완료' : '다음'}
          </Button>
        </footer>
      </main>
    </div>
  )
}
