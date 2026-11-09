import { useState, type ReactNode } from 'react'
import { Button } from '../../../shared/ui/Button'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { topStyleLabels, type StyleVector } from '../../../shared/types/preferences'

// 사진 고르기 UI 는 features/onboarding 이 구현한다. feature 간 직접 import 를 피하려고 pages 가 조립해 내려준다.
export type LookPickerRender = (props: {
  selected: number[]
  onChange: (lookIds: number[]) => void
  disabled: boolean
}) => ReactNode

const MIN_LOOKS = 3

type StyleEditorProps = {
  styles: StyleVector | null
  onSave: (lookIds: number[]) => Promise<void>
  renderLookPicker?: LookPickerRender
}

// 선호 스타일 섹션. 사진을 다시 고르면 자체 저장 버튼으로 lookIds 만 USER-03 으로 보낸다.
export function StyleEditor({ styles, onSave, renderLookPicker }: StyleEditorProps) {
  const [picking, setPicking] = useState(false)
  const [lookIds, setLookIds] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const styleNames = topStyleLabels(styles)

  function cancel() {
    setPicking(false)
    setLookIds([])
    setMessage('')
  }

  async function handleSave() {
    if (busy) return
    if (lookIds.length < MIN_LOOKS) {
      setMessage(`사진을 ${MIN_LOOKS}장 이상 골라주세요.`)
      return
    }
    setBusy(true)
    setMessage('')
    try {
      await onSave(lookIds)
    } catch (error) {
      setMessage(getErrorMessage(error, '스타일을 저장하지 못했어요. 다시 시도해주세요.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-body-small text-fg-secondary">{styleNames.join(', ') || '미설정'}</p>
      {renderLookPicker &&
        (picking ? (
          <>
            <p className="text-body-small text-fg-muted">
              마음에 드는 코디를 {MIN_LOOKS}장 이상 골라주세요. {lookIds.length}개 선택
            </p>
            {renderLookPicker({ selected: lookIds, onChange: setLookIds, disabled: busy })}
            {message && (
              <p role="alert" className="text-body-small text-danger">
                {message}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button size="md" disabled={busy} onClick={() => void handleSave()}>
                {busy ? '저장 중…' : '스타일 저장'}
              </Button>
              <Button variant="secondary" size="md" disabled={busy} onClick={cancel}>
                취소
              </Button>
            </div>
          </>
        ) : (
          <div>
            <Button variant="secondary" size="md" onClick={() => setPicking(true)}>
              사진 다시 고르기
            </Button>
          </div>
        ))}
    </div>
  )
}
