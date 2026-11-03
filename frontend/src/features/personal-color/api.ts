import { apiRequest } from '../../shared/api/client'
import { isPersonalColor } from '../../shared/types/personalColor'
import type { DiagnosisResult, DiagnosisStatus } from './types'

const DIAGNOSIS_STATUSES: DiagnosisStatus[] = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']

// COLOR-01. api/color.md 상세 명세 작성 전이라 API.md 3장 계약(multipart, 202 + diagnosisId)을 따른다.
export async function requestDiagnosis(image: Blob, signal?: AbortSignal) {
  const form = new FormData()
  form.append('image', image, image instanceof File ? image.name : 'face.jpg')
  const result = await apiRequest<{ diagnosisId: number }>('/personal-color/diagnoses', {
    method: 'POST',
    body: form,
    signal,
  })
  if (!Number.isInteger(result?.diagnosisId) || result.diagnosisId <= 0) {
    throw new Error('진단 접수 응답을 확인해주세요.')
  }
  return result.diagnosisId
}

// COLOR-02. DiagnosisStatus 는 PENDING → PROCESSING → COMPLETED | FAILED (DECISIONS #56).
export async function getDiagnosis(diagnosisId: number, signal?: AbortSignal) {
  const result = await apiRequest<DiagnosisResult>(`/personal-color/diagnoses/${diagnosisId}`, {
    signal,
  })
  if (!result || !DIAGNOSIS_STATUSES.includes(result.status)) {
    throw new Error('진단 상태 응답을 확인해주세요.')
  }
  if (
    result.status === 'COMPLETED' &&
    (!isPersonalColor(result.personalColor) ||
      typeof result.confidence !== 'number' ||
      result.confidence < 0 ||
      result.confidence > 1)
  ) {
    throw new Error('진단 결과 응답을 확인해주세요.')
  }
  return result
}
