import { useQuery } from '@tanstack/react-query'
import { getToken } from '../api/client'

export type Permission = 'temperatures' | 'cleaning' | 'documents'

export interface User {
  id: string
  username: string
  role: string
  permissions: Permission[]
}

interface MeResponse {
  user: User
}

export function useUser() {
  const token = getToken()
  const { data, isLoading, error } = useQuery({
    queryKey: ['auth', 'me', token ?? 'none'],
    queryFn: async () => {
      const r = await fetch('/api/auth/me', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (r.status === 401) return null
      if (!r.ok) throw new Error('Benutzerdaten laden fehlgeschlagen')
      const json = (await r.json()) as MeResponse
      return json.user
    },
    enabled: !!token,
  })

  const hasPermission = (perm: Permission): boolean => {
    if (!data) return false
    if (data.role === 'admin') return true
    return (data.permissions ?? []).includes(perm)
  }

  return { user: data ?? null, isLoading, error, hasPermission }
}
