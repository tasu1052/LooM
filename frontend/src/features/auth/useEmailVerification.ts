import { useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../shared/api/errorMessages'
import { confirmEmailVerification, requestEmailVerification } from './api'
import type { VerificationPurpose } from './api'

const RESEND_WAIT_SECONDS = 60
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

export function useEmailVerification(purpose: VerificationPurpose) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [verificationToken, setVerificationToken] = useState<string | null>(null)
  const [expiresAt, setExpiresAt] = useState<number | null>(null)
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number | null>(null)
  const [resendAt, setResendAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [errorSource, setErrorSource] = useState<'email' | 'code'>('email')
  const [notice, setNotice] = useState('')
  const operationId = useRef(0)

  useEffect(() => {
    const syncNow = () => setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    window.addEventListener('focus', syncNow)
    return () => {
      operationId.current += 1
      window.clearInterval(timer)
      window.removeEventListener('focus', syncNow)
    }
  }, [])

  const secondsUntilExpiry =
    expiresAt === null ? 0 : Math.max(0, Math.ceil((expiresAt - now) / 1000))
  const secondsUntilResend = resendAt === null ? 0 : Math.max(0, Math.ceil((resendAt - now) / 1000))
  const isVerified = Boolean(verificationToken) && tokenExpiresAt !== null && tokenExpiresAt > now
  const hasRequested = expiresAt !== null

  function isVerificationCurrent() {
    return Boolean(verificationToken) && tokenExpiresAt !== null && tokenExpiresAt > Date.now()
  }

  function changeEmail(value: string) {
    if (value.trim().toLowerCase() !== email.trim().toLowerCase()) {
      operationId.current += 1
      setPending(false)
      setCode('')
      setVerificationToken(null)
      setExpiresAt(null)
      setTokenExpiresAt(null)
      setResendAt(null)
      setError('')
      setNotice('')
    }
    setEmail(value)
  }

  function changeCode(value: string) {
    setCode(value.replace(/\D/g, '').slice(0, 6))
    setError('')
    setNotice('')
  }

  async function requestCode() {
    setErrorSource('email')
    const normalizedEmail = email.trim()
    if (!emailPattern.test(normalizedEmail)) {
      setError('이메일 주소를 확인해주세요.')
      return
    }
    if (secondsUntilResend > 0 || pending) return

    const currentOperation = ++operationId.current
    setPending(true)
    setError('')
    setNotice('')
    try {
      const result = await requestEmailVerification(normalizedEmail, purpose)
      if (operationId.current !== currentOperation) return
      const requestedAt = Date.now()
      setCode('')
      setVerificationToken(null)
      setTokenExpiresAt(null)
      setExpiresAt(requestedAt + result.expiresIn * 1000)
      setResendAt(requestedAt + RESEND_WAIT_SECONDS * 1000)
      setNow(requestedAt)
      setNotice('인증번호를 보냈어요. 이메일을 확인해주세요.')
    } catch (requestError) {
      if (operationId.current === currentOperation) {
        setError(
          getErrorMessage(requestError, '인증번호를 보내지 못했어요. 잠시 후 다시 시도해주세요.'),
        )
      }
    } finally {
      if (operationId.current === currentOperation) setPending(false)
    }
  }

  async function verifyCode() {
    setErrorSource('code')
    const normalizedEmail = email.trim()
    if (!/^[0-9]{6}$/.test(code)) {
      setError('인증번호 6자리를 입력해주세요.')
      return
    }
    if (expiresAt === null || expiresAt <= Date.now()) {
      setError('인증번호가 만료됐어요. 다시 요청해주세요.')
      return
    }
    if (pending) return

    const currentOperation = ++operationId.current
    setPending(true)
    setError('')
    setNotice('')
    try {
      const result = await confirmEmailVerification(normalizedEmail, purpose, code)
      if (operationId.current !== currentOperation) return
      const verifiedAt = Date.now()
      setVerificationToken(result.verificationToken)
      setTokenExpiresAt(verifiedAt + result.expiresIn * 1000)
      setNow(verifiedAt)
      setNotice('이메일 인증을 완료했어요.')
    } catch (verificationError) {
      if (operationId.current === currentOperation) {
        setError(
          getErrorMessage(verificationError, '인증번호를 확인하지 못했어요. 다시 확인해주세요.'),
        )
      }
    } finally {
      if (operationId.current === currentOperation) setPending(false)
    }
  }

  return {
    email,
    changeEmail,
    code,
    changeCode,
    verificationToken,
    hasRequested,
    isVerified,
    isVerificationCurrent,
    pending,
    error,
    errorSource,
    notice: verificationToken && !isVerified ? '' : notice,
    secondsUntilExpiry,
    secondsUntilResend,
    requestCode,
    verifyCode,
  }
}
