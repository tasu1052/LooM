import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import type { PersonalColor } from '../../../shared/types/personalColor'
import { getDiagnosis, requestDiagnosis } from '../api'

export const DIAGNOSIS_POLL_INTERVAL_MS = 2_000
// 비동기 진단 타임아웃 정책은 TBD(DECISIONS "아직 안 정한 것") — FE 는 과도한 대기만 끊는다.
export const DIAGNOSIS_POLL_TIMEOUT_MS = 120_000
// 폴링 중 일시 오류는 이 횟수까지 조용히 재시도하고, 연속 초과 시에만 오류로 처리한다.
export const MAX_POLL_RETRIES = 2

export type DiagnosisPhase =
  | { step: 'idle' }
  | { step: 'submitting' }
  | { step: 'analyzing' }
  | { step: 'completed'; personalColor: PersonalColor; confidence: number }
  | { step: 'failed'; reason: string }
  | { step: 'error'; message: string }

const FAILURE_FALLBACK = '사진에서 얼굴을 분석하지 못했어요. 가이드에 맞춰 다시 촬영해주세요.'
const ERROR_FALLBACK = '진단 요청에 실패했어요. 잠시 후 다시 시도해주세요.'
// COLOR-01 의 400 은 사진 형식·크기 위반(color.md) — 범용 "입력한 내용" 문구로는 원인을 알 수 없다.
const INVALID_IMAGE_MESSAGE = '사진을 받지 못했어요. JPEG · PNG, 10MB 이하 사진인지 확인해주세요.'
const TIMEOUT_MESSAGE = '진단이 평소보다 오래 걸리고 있어요. 다시 촬영해서 시도해주세요.'

export function useColorDiagnosis() {
  const [phase, setPhase] = useState<DiagnosisPhase>({ step: 'idle' })
  const runRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const cancelActiveRun = useCallback(() => {
    runRef.current += 1
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    abortRef.current?.abort()
    abortRef.current = null
  }, [])

  useEffect(() => cancelActiveRun, [cancelActiveRun])

  const submit = useCallback(
    async (image: Blob) => {
      cancelActiveRun()
      const run = runRef.current
      const controller = new AbortController()
      abortRef.current = controller
      setPhase({ step: 'submitting' })

      let diagnosisId: number
      try {
        diagnosisId = await requestDiagnosis(image, controller.signal)
      } catch (error) {
        if (runRef.current !== run) return
        const message =
          error instanceof ApiError && error.code === 'VALIDATION_ERROR'
            ? INVALID_IMAGE_MESSAGE
            : getErrorMessage(error, ERROR_FALLBACK)
        setPhase({ step: 'error', message })
        return
      }
      if (runRef.current !== run) return
      setPhase({ step: 'analyzing' })

      const startedAt = Date.now()
      let pollErrorCount = 0
      const poll = async () => {
        if (runRef.current !== run) return
        try {
          const result = await getDiagnosis(diagnosisId, controller.signal)
          if (runRef.current !== run) return
          pollErrorCount = 0
          if (result.status === 'COMPLETED') {
            setPhase({
              step: 'completed',
              // api.ts 가 COMPLETED 응답의 personalColor · confidence 를 검증한다.
              personalColor: result.personalColor as PersonalColor,
              confidence: result.confidence as number,
            })
            return
          }
          if (result.status === 'FAILED') {
            setPhase({ step: 'failed', reason: result.failureReason || FAILURE_FALLBACK })
            return
          }
          if (Date.now() - startedAt >= DIAGNOSIS_POLL_TIMEOUT_MS) {
            setPhase({ step: 'error', message: TIMEOUT_MESSAGE })
            return
          }
          timerRef.current = window.setTimeout(() => void poll(), DIAGNOSIS_POLL_INTERVAL_MS)
        } catch (error) {
          if (runRef.current !== run) return
          // 2초 간격 폴링이라 일시적인 네트워크 출렁임은 조용히 넘기고 연속 실패만 오류로 본다.
          pollErrorCount += 1
          if (
            pollErrorCount <= MAX_POLL_RETRIES &&
            Date.now() - startedAt < DIAGNOSIS_POLL_TIMEOUT_MS
          ) {
            timerRef.current = window.setTimeout(() => void poll(), DIAGNOSIS_POLL_INTERVAL_MS)
            return
          }
          setPhase({ step: 'error', message: getErrorMessage(error, ERROR_FALLBACK) })
        }
      }
      timerRef.current = window.setTimeout(() => void poll(), DIAGNOSIS_POLL_INTERVAL_MS)
    },
    [cancelActiveRun],
  )

  const reset = useCallback(() => {
    cancelActiveRun()
    setPhase({ step: 'idle' })
  }, [cancelActiveRun])

  return { phase, submit, reset }
}
