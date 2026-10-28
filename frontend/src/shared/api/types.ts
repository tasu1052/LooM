export type ApiResponse<T> = { data: T }
export type FieldError = { field: string; reason: string }
export type ApiErrorResponse = {
  error: { code: string; message: string; fields?: FieldError[] }
  requestId: string
}
