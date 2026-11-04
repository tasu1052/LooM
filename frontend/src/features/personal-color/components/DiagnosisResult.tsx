import { Button } from '../../../shared/ui/Button'
import type { PersonalColor } from '../../../shared/types/personalColor'
import { getPersonalColorTone } from '../model/palette'

type DiagnosisResultProps = {
  personalColor: PersonalColor
  confidence: number
  confirmLabel: string
  confirming: boolean
  confirmError: string
  onConfirm: () => void
  onRetry: () => void
}

export function DiagnosisResult({
  personalColor,
  confidence,
  confirmLabel,
  confirming,
  confirmError,
  onConfirm,
  onRetry,
}: DiagnosisResultProps) {
  const tone = getPersonalColorTone(personalColor)
  const confidencePercent = Math.round(confidence * 100)

  return (
    <div className="flex flex-1 flex-col gap-8">
      <section className="border border-line bg-surface p-6">
        <p className="font-mono text-label-mono uppercase text-fg-muted">{tone.value}</p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="break-keep text-heading-page text-fg">{tone.label}</h2>
          <p className="font-mono text-label-mono text-fg-accent">확신도 {confidencePercent}%</p>
        </div>
        <p className="mt-3 break-keep text-body-default text-fg-secondary">{tone.description}</p>
      </section>

      <section className="grid gap-3">
        <h3 className="text-ui-field-label text-fg">잘 어울리는 컬러 팔레트</h3>
        <ul className="m-0 grid max-w-lg list-none grid-cols-4 gap-3 p-0">
          {tone.palette.map((hex) => (
            <li key={hex} className="grid min-w-0 gap-2">
              <span
                aria-hidden="true"
                className="block aspect-square w-full rounded-full border border-line"
                // 팔레트 색은 진단 데이터(hex)라 디자인 토큰이 아니다. 데이터 값만 인라인으로 준다.
                style={{ backgroundColor: hex }}
              />
              <span className="truncate text-center font-mono text-label-mono uppercase text-fg-muted">
                {hex}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-auto flex flex-col gap-3 border-t border-line-subtle pt-6">
        {confirmError && (
          <p role="alert" className="text-body-small text-danger">
            {confirmError}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={onConfirm} disabled={confirming}>
            {confirming ? '저장하고 있어요…' : confirmLabel}
          </Button>
          <Button variant="secondary" size="lg" onClick={onRetry} disabled={confirming}>
            다시 진단하기
          </Button>
        </div>
      </footer>
    </div>
  )
}
