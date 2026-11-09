import { useState, type FormEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { AGE_GROUP_OPTIONS } from '../../../shared/types/userProfile'
import type { AgeGroup } from '../../../shared/types/userProfile'
import type { PersonalColor, ProfileUpdate, UserProfile } from '../types'
import { PERSONAL_COLORS } from '../options'

type ProfileEditorProps = {
  profile: UserProfile
  onSave: (changes: ProfileUpdate) => Promise<void>
}

// 항상 펼쳐 보이는 인라인 폼. 변경된 필드만 USER-03 으로 보낸다.
export function ProfileEditor({ profile, onSave }: ProfileEditorProps) {
  const [username, setUsername] = useState(profile.username)
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>(profile.information.ageGroup ?? '')
  const [personalColor, setPersonalColor] = useState<PersonalColor | ''>(
    profile.information.personalColor ?? '',
  )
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
    <form className="grid max-w-md gap-6" onSubmit={handleSubmit} aria-busy={busy}>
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
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? '저장 중…' : '프로필 저장'}
        </Button>
      </div>
    </form>
  )
}
