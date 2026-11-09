import { useState, type ReactNode } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Logo } from '../../../shared/ui/Logo'
import { Progress } from '../../../shared/ui/Progress'
import { cn } from '../../../shared/utils/cn'
import { logout } from '../../auth/logout'
import { FIT_OPTIONS } from '../model/options'
import type { OnboardingDraft } from '../model/onboardingDraft'

const STEPS = ['기본 정보', '취향 선택', '퍼스널 컬러']
const FOLDED_KEY = 'loom.onboarding.panelFolded'

// 단계가 바뀌면 화면이 새로 그려지므로 접힘 상태를 저장해 둔다.
function readFolded() {
  try {
    return sessionStorage.getItem(FOLDED_KEY) === 'true'
  } catch {
    return false
  }
}

function saveFolded(folded: boolean) {
  try {
    sessionStorage.setItem(FOLDED_KEY, String(folded))
  } catch {
    // 저장에 실패해도 현재 화면의 접기 동작은 그대로 쓴다.
  }
}

type OnboardingLayoutProps = {
  draft: OnboardingDraft
  children: ReactNode
}

export function OnboardingLayout({ draft, children }: OnboardingLayoutProps) {
  const [folded, setFolded] = useState(readFolded)
  const hideWhenFolded = folded && 'lg:hidden'

  function toggle() {
    saveFolded(!folded)
    setFolded(!folded)
  }

  return (
    <div
      className={cn(
        'grid min-h-svh grid-cols-1 grid-rows-[auto_1fr] bg-page text-fg transition-[grid-template-columns] duration-(--dur-base) ease-out',
        'lg:grid-rows-1',
        folded ? 'lg:grid-cols-[3.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[25%_minmax(0,1fr)]',
      )}
    >
      <aside
        className={cn(
          'relative flex min-w-0 flex-col gap-7 border-b border-line-strong p-6 lg:sticky lg:top-0 lg:h-svh lg:self-start lg:overflow-y-auto lg:border-r lg:border-b-0',
          folded ? 'lg:items-center lg:px-0 lg:pt-14' : 'lg:p-10',
        )}
      >
        <button
          type="button"
          aria-label={folded ? '단계 패널 펼치기' : '단계 패널 접기'}
          aria-expanded={!folded}
          onClick={toggle}
          className="absolute top-3 right-3 hidden size-8 cursor-pointer items-center justify-center border border-line bg-surface p-0 text-fg-muted hover:text-fg lg:flex"
        >
          <span aria-hidden="true">{folded ? '›' : '‹'}</span>
        </button>
        {folded && (
          <p className="hidden font-mono text-label-mono text-fg-muted lg:block">{draft.step}/3</p>
        )}
        <div className={cn('flex items-center justify-between gap-3', hideWhenFolded)}>
          <Logo />
          <Button
            variant="ghost"
            size="md"
            className="pr-0 text-fg-disabled lg:hidden"
            onClick={() => void logout()}
          >
            로그아웃
          </Button>
        </div>

        <section aria-label="온보딩 단계" className={cn('flex flex-col gap-3', hideWhenFolded)}>
          <p className="font-mono text-label-mono uppercase text-fg-muted">
            Step {String(draft.step).padStart(2, '0')} / 03
          </p>
          <Progress step={draft.step} total={3} aria-label="온보딩 진행" />
          <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0 text-body-micro">
            {STEPS.map((step, index) => (
              <li
                key={step}
                aria-current={index + 1 === draft.step ? 'step' : undefined}
                className={index + 1 === draft.step ? 'font-semibold text-fg' : 'text-fg-muted'}
              >
                {step}
              </li>
            ))}
          </ol>
        </section>

        <section
          className={cn(
            'hidden flex-col gap-4 border-t border-line-subtle pt-6 lg:flex',
            hideWhenFolded,
          )}
        >
          <div>
            <p className="text-title-default text-fg">추천 프로필</p>
            <p className="mt-2 text-body-small text-fg-muted">
              선택한 정보가 나에게 맞는 추천의 기준이 돼요.
            </p>
          </div>
          <dl className="m-0 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 text-body-small">
              <dt className="text-fg-muted">선호 핏</dt>
              <dd className="m-0 text-fg">
                {FIT_OPTIONS.find((option) => option.value === draft.fit)?.label ?? '미선택'}
              </dd>
            </div>
            {draft.step > 1 && (
              <>
                <div className="flex items-start justify-between gap-3 text-body-small">
                  <dt className="shrink-0 text-fg-muted">스타일</dt>
                  <dd className="m-0 text-right text-fg">
                    {draft.lookIds.length ? `${draft.lookIds.length}개 선택` : '미선택'}
                  </dd>
                </div>
              </>
            )}
          </dl>
          <p className="text-body-micro text-fg-muted">키와 몸무게는 선택 입력이에요.</p>
        </section>
        {!folded && (
          <Button
            variant="ghost"
            size="md"
            className="hidden h-auto self-start p-0 text-fg-disabled lg:mt-auto lg:inline-flex"
            onClick={() => void logout()}
          >
            로그아웃
          </Button>
        )}
      </aside>
      {children}
    </div>
  )
}
