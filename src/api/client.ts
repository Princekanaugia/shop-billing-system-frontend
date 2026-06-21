import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

const BASE_URL = '/api/v1'

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

// Attach access token from module-level store before each request
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const raw = sessionStorage.getItem('auth-storage')
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      const token = parsed?.state?.accessToken
      if (token) config.headers.Authorization = `Bearer ${token}`
    } catch {
      // ignore parse errors
    }
  }
  return config
})

let isRefreshing = false
let refreshQueue: Array<(token: string) => void> = []

function flushQueue(token: string) {
  refreshQueue.forEach((cb) => cb(token))
  refreshQueue = []
}

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (error.response?.status === 401 && !original._retry && !original.url?.includes('/auth/')) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshQueue.push((token) => {
            original.headers.Authorization = `Bearer ${token}`
            resolve(apiClient(original))
          })
        })
      }

      original._retry = true
      isRefreshing = true

      try {
        const res = await axios.post(
          `${BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        )
        const newToken: string = res.data.access_token

        // Update sessionStorage
        const raw = sessionStorage.getItem('auth-storage')
        if (raw) {
          const parsed = JSON.parse(raw)
          parsed.state.accessToken = newToken
          sessionStorage.setItem('auth-storage', JSON.stringify(parsed))
        }

        flushQueue(newToken)
        original.headers.Authorization = `Bearer ${newToken}`
        return apiClient(original)
      } catch {
        // Refresh failed — clear auth and redirect to login
        sessionStorage.removeItem('auth-storage')
        window.location.href = '/login'
        return Promise.reject(error)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data
    if (data?.error?.message) return data.error.message
    if (data?.message) return data.message
  }
  if (err instanceof Error) return err.message
  return 'An unexpected error occurred'
}
