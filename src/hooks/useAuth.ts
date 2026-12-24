import { useCallback, useEffect, useState } from 'react'
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile, type User } from 'firebase/auth'
import { auth } from '../lib/firebase'
import type { LoginValues, RegisterValues } from '../lib/schemas'

interface SessionUser { uid: string; displayName: string | null; email: string | null }
const snapshot = (user: User | null): SessionUser | null => user ? ({ uid: user.uid, displayName: user.displayName, email: user.email }) : null

export function useAuth() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [initializing, setInitializing] = useState(Boolean(auth))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!auth) return
    let active = true
    const unsubscribe = onAuthStateChanged(auth, (next) => {
      if (!active) return
      setUser(snapshot(next))
      setInitializing(false)
      setError(null)
    }, () => {
      if (!active) return
      setInitializing(false)
      setError('Không theo dõi được phiên đăng nhập. Hãy tải lại trang.')
    })
    return () => { active = false; unsubscribe() }
  }, [])

  const login = useCallback(async (values: LoginValues) => {
    if (!auth) throw new Error('Firebase unavailable')
    await signInWithEmailAndPassword(auth, values.email, values.password)
  }, [])
  const register = useCallback(async (values: RegisterValues) => {
    if (!auth) throw new Error('Firebase unavailable')
    const result = await createUserWithEmailAndPassword(auth, values.email, values.password)
    try {
      await updateProfile(result.user, { displayName: values.displayName })
      setUser(snapshot(result.user))
      return null
    } catch {
      setUser(snapshot(result.user))
      return 'Tài khoản đã được tạo và đăng nhập, nhưng chưa cập nhật được tên hiển thị.'
    }
  }, [])
  const logout = useCallback(async () => { if (auth) await signOut(auth) }, [])
  const getToken = useCallback(async (expectedUid?: string) => {
    if (!auth?.currentUser || (expectedUid && auth.currentUser.uid !== expectedUid)) throw new Error('Not signed in as expected user')
    return auth.currentUser.getIdToken(true)
  }, [])
  return { user, initializing, error, available: Boolean(auth), login, register, logout, getToken }
}
export type AuthSession = ReturnType<typeof useAuth>
