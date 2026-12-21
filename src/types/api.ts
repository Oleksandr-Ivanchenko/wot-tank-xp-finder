export interface WargamingApiResponse<T> {
  status: 'ok' | 'error'
  meta?: {
    count?: number
  }
  data?: T
  error?: WargamingApiError
}

export interface WargamingApiError {
  code: number
  message: string
  field?: string
  value?: string
}

export type ResearchPath = readonly string[]
