import { useState, useEffect } from 'react'
import { getToken, getStoredUser, setStoredUser, fetchApi, type StoredUser } from '../api/client'

export function useUser(): { user: StoredUser | null; loading: boolean } {
  const [user, setUser] = useState<StoredUser | null>(() => getStoredUser())
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const token = getToken()
    if (!token) {
      setUser(null)
      return
    }
    const stored = getStoredUser()
    if (stored) {
      setUser(stored)
      return
    }
    setLoading(true)
    fetchApi<{ user: StoredUser }>('/auth/me')
      .then((res) => {
        setStoredUser(res.user)
        setUser(res.user)
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  return { user, loading }
}
