import { useState, type FormEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { AGE_GROUP_OPTIONS } from '../../../shared/types/userProfile'
import { SITUATION_OPTIONS, STYLE_OPTIONS } from '../../../shared/types/preferences'
import type { AgeGroup } from '../../../shared/types/userProfile'
import type { PersonalColor, ProfileUpdate, UserProfile } from '../types'
import { PERSONAL_COLORS } from '../options'

function toggle<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
}

function sameSelection<T>(left: T[], right: T[]) {
  return left.length === right.length && left.every((item) => right.includes(item))
}

type ProfileEditorProps = {
  profile: UserProfile
  onSave: (changes: ProfileUpdate) => Promise<void>
  onCancel: () => void
}

export function ProfileEditor({ profile, onSave, onCancel }: ProfileEditorProps) {
  const [username, setUsername] = useState(profile.username)
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>(profile.information.ageGroup ?? '')
  const [personalColor, setPersonalColor] = useState<PersonalColor | ''>(
    profile.information.personalColor ?? '',
  )
  const [styles, setStyles] = useState(profile.styles)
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
    const changes: ProfileUpdate = {}
    if (name !== profile.username) changes.username = name
    if (ageGroup && ageGroup !== profile.information.ageGroup) changes.ageGroup = ageGroup
    if (personalColor && personalColor !== profile.information.personalColor)
      changes.personalColor = personalColor
    if (!sameSelection(styles, profile.styles)) changes.styles = styles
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
      <fieldset className="m-0 grid gap-3 border-0 p-0" disabled={busy}>
        <legend className="text-ui-field-label text-fg">선호 스타일</legend>
        <div className="flex flex-wrap gap-2">
          {STYLE_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              selected={styles.includes(option.value)}
              disabled={busy}
              onClick={() => setStyles(toggle(styles, option.value))}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </fieldset>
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
