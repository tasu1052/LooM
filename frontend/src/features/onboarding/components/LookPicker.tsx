import { useEffect, useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { LookCard } from '../../../shared/ui/LookCard'
import { Spinner } from '../../../shared/ui/Spinner'
import { getOnboardingLooks, type OnboardingLook } from '../api'

export type LookPickerProps = {
  selected: number[]
  onChange: (lookIds: number[]) => void
  disabled?: boolean
}

function toggle(values: number[], value: number) {
  return values.includes(value) ? values.filter((id) => id !== value) : [...values, value]
}

// 온보딩 ② 와 마이페이지 "사진 다시 고르기" 가 함께 쓴다 (USER-06).
export function LookPicker({ selected, onChange, disabled = false }: LookPickerProps) {
  const [looks, setLooks] = useState<OnboardingLook[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getOnboardingLooks(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setLooks(result)
        setFailed(result.length === 0)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [attempt])

  if (failed)
    return (
      <div className="grid justify-items-start gap-3 py-6">
        <p role="alert" className="text-body-small text-fg-muted">
          사진을 불러오지 못했어요.
        </p>
        <Button
          variant="secondary"
          size="md"
          onClick={() => {
            setFailed(false)
            setLooks(null)
            setAttempt((current) => current + 1)
          }}
        >
          다시 시도
        </Button>
      </div>
    )
  if (!looks) return <Spinner label="사진을 불러오고 있어요" className="py-10" />

  return (
    <div role="group" aria-label="코디 사진 선택" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {looks.map((look, index) => {
        const number = String(index + 1).padStart(2, '0')
        return (
          <LookCard
            key={look.lookId}
            src={look.imageUrl}
            alt={`코디 ${number}`}
            number={number}
            selected={selected.includes(look.lookId)}
            disabled={disabled}
            onClick={() => onChange(toggle(selected, look.lookId))}
          />
        )
      })}
    </div>
  )
}
