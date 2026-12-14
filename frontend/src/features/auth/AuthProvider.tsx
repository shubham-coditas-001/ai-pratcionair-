import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, setAccessToken, setLogoutHandler, tryRefresh } from '@/lib/api'
import type { Role, User } from '@/lib/types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const qc = useQueryClient()

  const clear = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    qc.clear()
  }, [qc])

  useEffect(() => {
    setLogoutHandler(clear)
    // restore session from refresh cookie
    ;(async () => {
      if (await tryRefresh()) {
        try {
          setUser(await api<User>('/auth/me'))
        } catch {
          clear()
        }
      }
      setLoading(false)
    })()
  }, [clear])

  const login = async (email: string, password: string) => {
    const data = await api<{ accessToken: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } })
    setAccessToken(data.accessToken)
    setUser(data.user)
    return data.user
  }

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined)
    clear()
  }

  const hasRole = (...roles: Role[]) => !!user && roles.includes(user.role)

  return <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
