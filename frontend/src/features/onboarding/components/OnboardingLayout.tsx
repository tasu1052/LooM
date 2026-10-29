import type { ReactNode } from 'react'
import { Logo } from '../../../shared/ui/Logo'
import { Progress } from '../../../shared/ui/Progress'
import { AGE_GROUPS, FIT_OPTIONS, GENDERS, optionLabel } from '../model/options'
import type { OnboardingDraft } from '../model/onboardingDraft'

const STEPS = ['기본 정보', '취향 선택', '퍼스널 컬러']

type OnboardingLayoutProps = {
  draft: OnboardingDraft
  children: ReactNode
}

export function OnboardingLayout({ draft, children }: OnboardingLayoutProps) {
  return (
    <div className="grid min-h-svh grid-cols-1 bg-page text-fg lg:grid-cols-[25%_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col gap-7 border-b border-line-strong p-6 lg:min-h-svh lg:border-r lg:border-b-0 lg:p-10">
        <Logo />

        <section aria-label="온보딩 단계" className="flex flex-col gap-3">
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

        <section className="flex flex-col gap-4 border-t border-line-subtle pt-6">
          <div>
            <p className="text-title-default text-fg">추천 프로필</p>
            <p className="mt-2 text-body-small text-fg-muted">
              선택한 정보가 나에게 맞는 추천의 기준이 돼요.
            </p>
          </div>
          <dl className="m-0 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 text-body-small">
              <dt className="text-fg-muted">성별</dt>
              <dd className="m-0 text-fg">{optionLabel(GENDERS, draft.gender)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 text-body-small">
              <dt className="text-fg-muted">연령대</dt>
              <dd className="m-0 text-fg">{optionLabel(AGE_GROUPS, draft.ageGroup)}</dd>
            </div>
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
                    {draft.styles.length ? `${draft.styles.length}개 선택` : '미선택'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3 text-body-small">
                  <dt className="shrink-0 text-fg-muted">상황</dt>
                  <dd className="m-0 text-right text-fg">
                    {draft.situations.length ? `${draft.situations.length}개 선택` : '미선택'}
                  </dd>
                </div>
              </>
            )}
          </dl>
          <p className="text-body-micro text-fg-muted">
            온보딩을 건너뛸 수는 없어요. 키와 몸무게는 선택 입력이에요.
          </p>
        </section>
      </aside>
      {children}
    </div>
  )
}
