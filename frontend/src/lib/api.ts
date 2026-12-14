/** Fetch wrapper: bearer token in memory, refresh via httpOnly cookie on 401 (AUTH-FE-04) */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message)
  }
}

let accessToken: string | null = null
let onLogout: (() => void) | null = null
let refreshing: Promise<boolean> | null = null

export const setAccessToken = (t: string | null) => { accessToken = t }
export const getAccessToken = () => accessToken
export const setLogoutHandler = (fn: () => void) => { onLogout = fn }

export async function tryRefresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then(async (r) => {
        if (!r.ok) return false
        const body = await r.json()
        accessToken = body.data.accessToken
        return true
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

type Opts = Omit<RequestInit, 'body'> & { body?: unknown; raw?: boolean }

export async function api<T = unknown>(path: string, opts: Opts = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) }
  const isForm = opts.body instanceof FormData
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const res = await fetch(`/api${path}`, {
    ...opts,
    headers,
    credentials: 'include',
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
  })
  if (res.status === 401 && !retried && !path.startsWith('/auth/')) {
    if (await tryRefresh()) return api<T>(path, opts, true)
    onLogout?.()
  }
  if (opts.raw) {
    if (!res.ok) throw new ApiError(res.status, 'ERROR', 'Download failed')
    return res as unknown as T
  }
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const e = body.error ?? {}
    throw new ApiError(res.status, e.code ?? 'ERROR', e.message ?? 'Request failed', e.details)
  }
  return body.data as T
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

export async function download(path: string, filename: string) {
  const res = await api<Response>(path, { raw: true })
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
