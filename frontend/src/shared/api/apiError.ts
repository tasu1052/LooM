import type { FieldError } from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields: FieldError[]
  readonly requestId?: string

  constructor(status: number, payload: unknown) {
    const body = typeof payload === 'object' && payload !== null ? payload : {}
    const error =
      'error' in body && typeof body.error === 'object' && body.error !== null ? body.error : {}
    super(
      'message' in error && typeof error.message === 'string'
        ? error.message
        : '요청을 처리하지 못했어요.',
    )
    this.name = 'ApiError'
    this.status = status
    this.code = 'code' in error && typeof error.code === 'string' ? error.code : undefined
    this.requestId =
      'requestId' in body && typeof body.requestId === 'string' ? body.requestId : undefined
    this.fields =
      'fields' in error && Array.isArray(error.fields)
        ? error.fields.filter(
            (item): item is FieldError =>
              typeof item === 'object' &&
              item !== null &&
              typeof item.field === 'string' &&
              typeof item.reason === 'string',
          )
        : []
  }
}
