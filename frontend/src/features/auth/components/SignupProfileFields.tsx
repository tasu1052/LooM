import { Checkbox } from '../../../shared/ui/Checkbox'
import { Input } from '../../../shared/ui/Input'
import { AGE_GROUP_OPTIONS, GENDER_OPTIONS } from '../../../shared/types/userProfile'
import type { AgeGroup, Gender } from '../../../shared/types/userProfile'
import { Link } from 'react-router'

export type SignupProfileValues = {
  username: string
  gender: Gender | null
  ageGroup: AgeGroup | null
  termsAgreed: boolean
  // 화면에서만 확인한다. 서버로 보내지 않고 저장하지 않는다 (임시)
  privacyAgreed: boolean
}

type SignupProfileFieldsProps = {
  values: SignupProfileValues
  onChange: (values: Partial<SignupProfileValues>) => void
  disabled?: boolean
}

export function SignupProfileFields({
  values,
  onChange,
  disabled = false,
}: SignupProfileFieldsProps) {
  return (
    <>
      <Input
        label="닉네임"
        name="username"
        autoComplete="nickname"
        value={values.username}
        onChange={(event) => onChange({ username: event.currentTarget.value })}
        onClear={() => onChange({ username: '' })}
        disabled={disabled}
        required
      />

      <fieldset className="m-0 grid gap-3 border-0 p-0" disabled={disabled}>
        <legend className="mb-3 p-0 text-ui-field-label text-fg">성별</legend>
        <div className="flex flex-wrap gap-3">
          {GENDER_OPTIONS.map((option) => (
            <label key={option.value} className="block cursor-pointer">
              <input
                className="peer sr-only"
                type="radio"
                name="signup-gender"
                value={option.value}
                checked={values.gender === option.value}
                onChange={() => onChange({ gender: option.value })}
                required
              />
              <span className="inline-flex h-11 items-center justify-center border border-line bg-page px-5 text-body-default text-fg transition-colors peer-checked:border-line-strong peer-checked:bg-inverse peer-checked:text-fg-inverse peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-1">
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 grid gap-3 border-0 p-0" disabled={disabled}>
        <legend className="mb-3 p-0 text-ui-field-label text-fg">연령대</legend>
        <div className="grid grid-cols-4 gap-1 min-[701px]:gap-3">
          {AGE_GROUP_OPTIONS.map((option) => (
            <label key={option.value} className="block cursor-pointer">
              <input
                className="peer sr-only"
                type="radio"
                name="signup-age-group"
                value={option.value}
                checked={values.ageGroup === option.value}
                onChange={() => onChange({ ageGroup: option.value })}
                required
              />
              <span className="flex h-full min-h-11 items-center justify-center border border-line bg-page px-0.5 text-center text-body-small text-fg transition-colors min-[701px]:px-2 min-[701px]:text-body-default peer-checked:border-line-strong peer-checked:bg-inverse peer-checked:text-fg-inverse peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-1">
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-2">
          <Checkbox
            label="이용약관에 동의합니다 (필수)"
            name="termsAgreed"
            checked={values.termsAgreed}
            onChange={(event) => onChange({ termsAgreed: event.currentTarget.checked })}
            disabled={disabled}
            required
            className="text-body-small"
          />
          <Link
            to="/terms"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="이용약관 보기"
            className="text-body-small text-fg underline"
          >
            보기
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-x-2">
          <Checkbox
            label="개인정보 수집 · 이용에 동의합니다 (필수)"
            name="privacyAgreed"
            checked={values.privacyAgreed}
            onChange={(event) => onChange({ privacyAgreed: event.currentTarget.checked })}
            disabled={disabled}
            required
            className="text-body-small"
          />
          <Link
            to="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="개인정보 처리방침 보기"
            className="text-body-small text-fg underline"
          >
            보기
          </Link>
        </div>
      </div>
    </>
  )
}
