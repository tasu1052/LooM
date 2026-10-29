import { Button } from '../../../shared/ui/Button'

type PersonalColorPendingStepProps = {
  onBack: () => void
}

export function PersonalColorPendingStep({ onBack }: PersonalColorPendingStepProps) {
  return (
    <main className="flex min-w-0 flex-col px-6 pt-8 pb-8 sm:px-10 lg:min-h-svh lg:px-14 lg:pt-12 lg:pb-10">
      <header>
        <p className="font-mono text-label-mono uppercase text-fg-accent">Personal color</p>
        <h1 className="mt-3 break-keep text-heading-page text-fg">퍼스널 컬러를 선택해요</h1>
      </header>
      <section className="mt-8 border border-line p-6" role="status">
        <p className="text-body-default text-fg">
          퍼스널 컬러 진단과 직접 선택 화면은 다음 온보딩 작업에서 연결돼요.
        </p>
        <p className="mt-3 text-body-small text-fg-muted">
          입력한 기본 정보와 취향은 이 브라우저 세션에 보관돼요. USER-02 전체 저장은 마지막 단계가
          연결된 뒤 진행해요.
        </p>
      </section>
      <footer className="mt-auto flex justify-start border-t border-line-subtle pt-6">
        <Button variant="secondary" size="md" onClick={onBack}>
          이전 단계
        </Button>
      </footer>
    </main>
  )
}
