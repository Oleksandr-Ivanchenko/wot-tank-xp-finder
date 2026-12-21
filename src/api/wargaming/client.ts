export interface WargamingApiConfig {
  applicationId: string
  endpoint: string
  timeoutMs?: number
}

export interface WargamingApiErrorDetails {
  code: number
  message: string
  field?: string
  value?: string
}

export class WargamingApiError extends Error {
  readonly code?: number
  readonly field?: string
  readonly value?: string

  constructor(message: string, details?: WargamingApiErrorDetails) {
    super(message)
    this.name = 'WargamingApiError'
    this.code = details?.code
    this.field = details?.field
    this.value = details?.value
  }
}

export interface WargamingApiResponse<T> {
  status: 'ok' | 'error'
  meta?: {
    count?: number
  }
  data?: T
  error?: WargamingApiErrorDetails
}

export interface FetchResponse {
  ok: boolean
  status: number
  statusText: string
  json(): Promise<unknown>
}

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<FetchResponse>

export interface WargamingApiClient {
  request<T>(
    path: string,
    parameters: Readonly<Record<string, string | number | undefined>>,
    validate: (value: unknown) => value is T,
    cacheable?: boolean,
  ): Promise<T>
  clearCache(): void
}

const defaultFetch: FetchLike = (input, init) => fetch(input, init)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function createWargamingApiClient(
  config: WargamingApiConfig,
  fetchImpl: FetchLike = defaultFetch,
  initialCache?: Map<string, unknown>,
): WargamingApiClient {
  const cache = initialCache ?? new Map<string, unknown>()
  const timeoutMs = config.timeoutMs ?? 10_000

  async function request<T>(
    path: string,
    parameters: Readonly<Record<string, string | number | undefined>>,
    validate: (value: unknown) => value is T,
    cacheable = false,
  ): Promise<T> {
    if (!config.applicationId.trim()) {
      throw new WargamingApiError(
        'Wargaming application_id is not configured',
      )
    }
    const url = new URL(path, `${config.endpoint.replace(/\/$/, '')}/`)
    url.searchParams.set('application_id', config.applicationId)
    for (const [key, value] of Object.entries(parameters)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }

    const cached = cache.get(url.toString())
    if (cacheable && cached !== undefined) return cached as T

    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs)

    let response: FetchResponse
    try {
      response = await fetchImpl(url.toString(), { signal: controller.signal })
    } catch (error) {
      if (controller.signal.aborted) {
        throw new WargamingApiError(`Wargaming API request timed out after ${timeoutMs}ms`)
      }
      throw new WargamingApiError(
        error instanceof Error ? error.message : 'Wargaming API request failed',
      )
    } finally {
      window.clearTimeout(timeout)
    }

    if (!response.ok) {
      throw new WargamingApiError(
        `Wargaming API HTTP error ${response.status}: ${response.statusText}`,
      )
    }

    let body: unknown
    try {
      body = await response.json()
    } catch {
      throw new WargamingApiError('Wargaming API returned invalid JSON')
    }

    if (!isRecord(body) || typeof body.status !== 'string') {
      throw new WargamingApiError('Wargaming API returned an invalid response')
    }
    if (body.status === 'error') {
      const error = isRecord(body.error)
        ? body.error
        : undefined
      const code = typeof error?.code === 'number' ? error.code : undefined
      const message =
        typeof error?.message === 'string'
          ? error.message
          : 'Wargaming API returned an error'
      throw new WargamingApiError(message, {
        code: code ?? 0,
        message,
        field: typeof error?.field === 'string' ? error.field : undefined,
        value: typeof error?.value === 'string' ? error.value : undefined,
      })
    }
    if (body.status !== 'ok' || !Object.hasOwn(body, 'data')) {
      throw new WargamingApiError('Wargaming API returned an invalid response')
    }
    if (!validate(body.data)) {
      throw new WargamingApiError('Wargaming API response does not match the expected shape')
    }

    if (cacheable) cache.set(url.toString(), body.data)
    return body.data
  }

  return {
    request,
    clearCache: () => cache.clear(),
  }
}
