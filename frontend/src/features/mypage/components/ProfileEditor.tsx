import { useState, type FormEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { MeasureInput } from '../../../shared/ui/MeasureInput'
import { Select } from '../../../shared/ui/Select'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { AGE_GROUP_OPTIONS } from '../../../shared/types/userProfile'
import type { AgeGroup } from '../../../shared/types/userProfile'
import type { Fit, PersonalColor, ProfileUpdate, UserProfile } from '../types'
import { FIT_OPTIONS, PERSONAL_COLORS } from '../options'

type ProfileEditorProps = {
  profile: UserProfile
  onSave: (changes: ProfileUpdate) => Promise<void>
}

function toMeasure(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

// 온보딩 ①(USER-02)과 같은 서버 범위. 빈 칸은 보내지 않는다 — USER-03 은 명시적 null 을 거부해 값 비우기 미지원 (user-profile.md).
function measureError(heightCm: string, weightKg: string) {
  const height = toMeasure(heightCm)
  const weight = toMeasure(weightKg)
  const errors = []
  if (heightCm.trim() && (height === null || height < 100 || height > 250))
    errors.push('키는 100~250cm 로 입력해주세요.')
  if (weightKg.trim() && (weight === null || weight < 30 || weight > 200))
    errors.push('몸무게는 30~200kg 로 입력해주세요.')
  // 둘 다 틀리면 둘 다 보여준다 — 키를 고쳐야 몸무게 안내가 나오던 문제 (USER-TC-08, -175)
  return errors.join(' ')
}

// 항상 펼쳐 보이는 인라인 폼. 변경된 필드만 USER-03 으로 보낸다.
export function ProfileEditor({ profile, onSave }: ProfileEditorProps) {
  const info = profile.information
  const [username, setUsername] = useState(profile.username)
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>(info.ageGroup ?? '')
  const [heightCm, setHeightCm] = useState(info.heightCm?.toString() ?? '')
  const [weightKg, setWeightKg] = useState(info.weightKg?.toString() ?? '')
  const [personalFit, setPersonalFit] = useState<Fit | ''>(info.personalFit ?? '')
  const [personalColor, setPersonalColor] = useState<PersonalColor | ''>(info.personalColor ?? '')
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
    const error = measureError(heightCm, weightKg)
    if (error) {
      setMessage(error)
      return
    }
    const height = toMeasure(heightCm)
    const weight = toMeasure(weightKg)
    const changes: ProfileUpdate = {}
    if (name !== profile.username) changes.username = name
    if (ageGroup && ageGroup !== info.ageGroup) changes.ageGroup = ageGroup
    if (height !== null && height !== info.heightCm) changes.heightCm = height
    if (weight !== null && weight !== info.weightKg) changes.weightKg = weight
    if (personalFit && personalFit !== info.personalFit) changes.personalFit = personalFit
    if (personalColor && personalColor !== info.personalColor) changes.personalColor = personalColor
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
      <div className="grid gap-6 sm:grid-cols-2">
        <MeasureInput
          label="키"
          name="heightCm"
          unit="cm"
          placeholder="선택"
          value={heightCm}
          onChange={(event) => setHeightCm(event.currentTarget.value)}
          disabled={busy}
        />
        <MeasureInput
          label="몸무게"
          name="weightKg"
          unit="kg"
          placeholder="선택"
          value={weightKg}
          onChange={(event) => setWeightKg(event.currentTarget.value)}
          disabled={busy}
        />
      </div>
      <Select
        label="선호 핏"
        value={personalFit}
        onChange={(event) => setPersonalFit(event.currentTarget.value as Fit | '')}
        disabled={busy}
      >
        <option value="">선택</option>
        {FIT_OPTIONS.map((option) => (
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
