import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'

export function WithdrawDialog({
  open,
  onClose,
  onWithdraw,
}: {
  open: boolean
  onClose: () => void
  onWithdraw: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function close() {
    if (busy) return
    setError('')
    onClose()
  }

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await onWithdraw()
    } catch (withdrawError) {
      setError(getErrorMessage(withdrawError, '탈퇴하지 못했어요. 잠시 후 다시 시도해주세요.'))
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="정말 탈퇴할까요?"
      actions={
        <>
          <Button variant="secondary" size="md" onClick={close} disabled={busy}>
            취소
          </Button>
          <Button size="md" onClick={() => void confirm()} disabled={busy}>
            {busy ? '탈퇴 중…' : '탈퇴하기'}
          </Button>
        </>
      }
    >
      <p>개인정보가 삭제되고 되돌릴 수 없어요. 같은 계정으로 다시 가입하면 새 회원으로 시작해요.</p>
      {error && (
        <p role="alert" className="mt-2 text-body-small text-danger">
          {error}
        </p>
      )}
    </Dialog>
  )
}
