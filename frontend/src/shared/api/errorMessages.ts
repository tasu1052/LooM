import { ApiError } from './apiError'

const apiErrorMessages: Record<string, string> = {
  UNAUTHORIZED: '이메일 또는 비밀번호를 확인해주세요.',
  VALIDATION_ERROR: '입력한 내용을 확인해주세요.',
  RATE_LIMITED: '요청이 너무 많아요. 잠시 후 다시 시도해주세요.',
}

export function getErrorMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback
  if (error.code && apiErrorMessages[error.code]) return apiErrorMessages[error.code]
  return error.message || fallback
}
