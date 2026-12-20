export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  token?: string
  signal?: AbortSignal
}

function errorMessage(data: unknown, status: number): string {
  if (status >= 500) {
    return 'Сервер временно недоступен. Попробуйте ещё раз позже.'
  }

  if (data && typeof data === 'object' && 'message' in data) {
    const message = data.message

    if (typeof message === 'string') {
      return message
    }

    if (Array.isArray(message) && message.every((value) => typeof value === 'string')) {
      return message.join(' ')
    }
  }

  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}

async function request<T>(
  path: string,
  options: ApiOptions,
  readResponse: (response: Response) => Promise<T>,
  accept: string,
): Promise<T> {
  const headers = new Headers({ Accept: accept })

  const isFormData = options.body instanceof FormData

  if (options.body !== undefined && !isFormData) {
    headers.set('Content-Type', 'application/json')
  }

  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`)
  }

  const controller = new AbortController()
  let timedOut = false
  const cancel = () => controller.abort()
  const timeout = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, 15_000)
  options.signal?.addEventListener('abort', cancel, { once: true })

  if (options.signal?.aborted) {
    controller.abort()
  }

  try {
    const response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: isFormData
        ? (options.body as FormData)
        : options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
    })

    if (!response.ok) {
      const data: unknown = await response.json().catch(() => null)
      throw new ApiError(errorMessage(data, response.status), response.status)
    }

    return await readResponse(response)
  } catch (error) {
    // Смену фильтра или уход со страницы не показываем как сетевую ошибку.
    if (options.signal?.aborted) {
      throw new DOMException('Запрос отменён', 'AbortError')
    }

    if (timedOut) {
      throw new ApiError('Сервер не ответил вовремя. Попробуйте ещё раз.', 0)
    }

    if (error instanceof ApiError) {
      throw error
    }

    throw new ApiError(
      'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.',
      0,
    )
  } finally {
    window.clearTimeout(timeout)
    options.signal?.removeEventListener('abort', cancel)
  }
}

export function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  return request(
    path,
    options,
    async (response) => {
      if (response.status === 204) {
        return undefined as T
      }

      const data: unknown = await response.json().catch(() => null)

      if (data === null) {
        throw new ApiError('Сервер вернул неожиданный ответ. Попробуйте ещё раз.', response.status)
      }

      return data as T
    },
    'application/json',
  )
}

export function apiBlob(path: string, options: ApiOptions = {}): Promise<Blob> {
  return request(path, options, (response) => response.blob(), 'image/jpeg, image/png, image/webp')
}

export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'Не удалось выполнить действие. Попробуйте ещё раз.'
}
