import { useState, type FormEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { isValidPassword, PASSWORD_REQUIREMENTS } from '../../../shared/utils/password'
import { CurrentPasswordMismatchError, SessionCheckError } from '../api'

export function PasswordEditor({
  onCancel,
  onChangePassword,
}: {
  onCancel: () => void
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (!isValidPassword(newPassword)) {
      setError(PASSWORD_REQUIREMENTS)
      return
    }
    if (newPassword !== confirmation) {
      setError('새 비밀번호가 일치하지 않아요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onChangePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      setComplete(true)
    } catch (changeError) {
      if (changeError instanceof CurrentPasswordMismatchError)
        setError('현재 비밀번호를 확인해주세요.')
      else if (changeError instanceof SessionCheckError)
        setError('로그인 상태를 확인하지 못했어요. 다시 시도해주세요.')
      else
        setError(getErrorMessage(changeError, '비밀번호를 변경하지 못했어요. 다시 시도해주세요.'))
    } finally {
      setBusy(false)
    }
  }

  if (complete)
    return (
      <section className="grid gap-4 border-t border-line-subtle py-6">
        <p role="status" className="text-body-small text-fg">
          비밀번호를 변경했어요.
        </p>
        <Button variant="secondary" size="md" onClick={onCancel}>
          닫기
        </Button>
      </section>
    )
  return (
    <form
      className="grid gap-6 border-t border-line-subtle py-6"
      onSubmit={handleSubmit}
      aria-busy={busy}
    >
      <h2 className="text-title-large text-fg">비밀번호 변경</h2>
      <Input
        label="현재 비밀번호"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.currentTarget.value)}
        disabled={busy}
        required
      />
      <Input
        label="새 비밀번호"
        type="password"
        autoComplete="new-password"
        value={newPassword}
        onChange={(event) => setNewPassword(event.currentTarget.value)}
        minLength={8}
        maxLength={64}
        disabled={busy}
        required
      />
      <Input
        label="새 비밀번호 확인"
        type="password"
        autoComplete="new-password"
        value={confirmation}
        onChange={(event) => setConfirmation(event.currentTarget.value)}
        maxLength={64}
        disabled={busy}
        required
      />
      {error && (
        <p role="alert" className="text-body-small text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? '변경 중…' : '비밀번호 변경'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          취소
        </Button>
      </div>
    </form>
  )
}
