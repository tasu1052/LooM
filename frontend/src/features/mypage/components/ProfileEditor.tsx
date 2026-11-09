import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { AGE_GROUP_OPTIONS } from '../../../shared/types/userProfile'
import { SITUATION_OPTIONS } from '../../../shared/types/preferences'
import type { AgeGroup } from '../../../shared/types/userProfile'
import type { PersonalColor, ProfileUpdate, UserProfile } from '../types'
import { PERSONAL_COLORS } from '../options'

function toggle<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}

function sameSelection<T>(left: T[], right: T[]) {
  return left.length === right.length && left.every((item) => right.includes(item))
}

// 사진 고르기 UI 는 features/onboarding 이 구현한다. feature 간 직접 import 를 피하려고 pages 가 조립해 내려준다.
export type LookPickerRender = (props: {
  selected: number[]
  onChange: (lookIds: number[]) => void
  disabled: boolean
}) => ReactNode

const MIN_LOOKS = 3

type ProfileEditorProps = {
  profile: UserProfile
  onSave: (changes: ProfileUpdate) => Promise<void>
  onCancel: () => void
  renderLookPicker?: LookPickerRender
}

export function ProfileEditor({ profile, onSave, onCancel, renderLookPicker }: ProfileEditorProps) {
  const [username, setUsername] = useState(profile.username)
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>(profile.information.ageGroup ?? '')
  const [personalColor, setPersonalColor] = useState<PersonalColor | ''>(
    profile.information.personalColor ?? '',
  )
  const [pickingLooks, setPickingLooks] = useState(false)
  const [lookIds, setLookIds] = useState<number[]>([])
  const [situations, setSituations] = useState(profile.situations)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const name = username.trim()
    if (!name || name.length > 50) {
      setMessage('닉네임은 1~50자로 입력해주세요.')
      return
    }
    if (pickingLooks && lookIds.length < MIN_LOOKS) {
      setMessage(`사진을 ${MIN_LOOKS}장 이상 골라주세요.`)
      return
    }
    const changes: ProfileUpdate = {}
    if (name !== profile.username) changes.username = name
    if (ageGroup && ageGroup !== profile.information.ageGroup) changes.ageGroup = ageGroup
    if (personalColor && personalColor !== profile.information.personalColor)
      changes.personalColor = personalColor
    if (pickingLooks) changes.lookIds = lookIds
    if (!sameSelection(situations, profile.situations)) changes.situations = situations
    if (Object.keys(changes).length === 0) {
      setMessage('변경된 정보가 없어요.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      await onSave(changes)
    } catch (error) {
      setMessage(getErrorMessage(error, '정보를 저장하지 못했어요. 다시 시도해주세요.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="grid gap-6 border-t border-line-strong py-6"
      onSubmit={handleSubmit}
      aria-busy={busy}
    >
      <h2 className="text-title-large text-fg">프로필 수정</h2>
      <Input
        label="닉네임"
        value={username}
        maxLength={50}
        onChange={(event) => setUsername(event.currentTarget.value)}
        disabled={busy}
        required
      />
      <Select
        label="연령대"
        value={ageGroup}
        onChange={(event) => setAgeGroup(event.currentTarget.value as AgeGroup | '')}
        disabled={busy}
      >
        <option value="">선택</option>
        {AGE_GROUP_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      {renderLookPicker && (
        <section className="grid gap-3">
          <h3 className="text-ui-field-label text-fg">선호 스타일</h3>
          {pickingLooks ? (
            <>
              <p className="text-body-small text-fg-muted">
                마음에 드는 코디를 {MIN_LOOKS}장 이상 골라주세요. {lookIds.length}개 선택
              </p>
              {renderLookPicker({ selected: lookIds, onChange: setLookIds, disabled: busy })}
              <Button
                variant="ghost"
                size="md"
                disabled={busy}
                onClick={() => {
                  setPickingLooks(false)
                  setLookIds([])
                }}
              >
                사진 그대로 두기
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              size="md"
              disabled={busy}
              onClick={() => setPickingLooks(true)}
            >
              사진 다시 고르기
            </Button>
          )}
        </section>
      )}
      <fieldset className="m-0 grid gap-3 border-0 p-0" disabled={busy}>
        <legend className="text-ui-field-label text-fg">자주 입는 상황</legend>
        <div className="flex flex-wrap gap-2">
          {SITUATION_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              selected={situations.includes(option.value)}
              disabled={busy}
              onClick={() => setSituations(toggle(situations, option.value))}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </fieldset>
      <Select
        label="퍼스널 컬러"
        value={personalColor}
        onChange={(event) => setPersonalColor(event.currentTarget.value as PersonalColor | '')}
        disabled={busy}
      >
        <option value="">선택</option>
        {PERSONAL_COLORS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      {message && (
        <p role="alert" className="text-body-small text-danger">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? '저장 중…' : '저장'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          취소
        </Button>
      </div>
    </form>
  )
}
