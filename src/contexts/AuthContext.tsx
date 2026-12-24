import { createContext, useContext, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { AppState, User, UserRole } from '../types/entities'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../types/auth'
import { dataService } from '../lib/data-service'
import { canEdit, canView, type Section } from '../lib/permissions'
import { scopeState } from '../lib/scope'
import { getLedger, type Ledger } from '../lib/selectors'

const STORAGE_KEY = 'smartvhod-user'

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => string | undefined
  logout: () => void
  switchRole: (role: UserRole) => void
}

const AuthContext = createContext<AuthContextType | null>(null)
const DataContext = createContext<(AppState & { ledger: Ledger }) | null>(null)

function activeUser(state: AppState, id: string | null): User | null {
  return state.users.find((u) => u.id === id && u.isActive) ?? null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(dataService.subscribe, dataService.getState)
  // Read before the first render, so a refresh keeps the user where they were
  const [userId, setUserId] = useState(() => localStorage.getItem(STORAGE_KEY))
  const user = activeUser(state, userId)
  // Changes are signed with the current user
  useLayoutEffect(() => { if (user) dataService.actor = user }, [user])

  const data = useMemo(() => (user ? { ...scopeState(state, user), ledger: getLedger(state) } : null), [state, user])

  const signIn = (next: User) => {
    localStorage.setItem(STORAGE_KEY, next.id)
    dataService.transact((tx) => tx.log('login', 'session', next), next)
    setUserId(next.id)
  }

  const value: AuthContextType = {
    user,
    login: (email, password) => {
      const found = state.users.find((u) => u.email === email.trim().toLowerCase())
      if (!found || password !== DEMO_PASSWORD) return 'Грешен имейл или парола.'
      if (!found.isActive) return 'Този профил е деактивиран. Обърнете се към администратора.'
      signIn(found)
      return undefined
    },
    logout: () => {
      if (user) dataService.transact((tx) => tx.log('logout', 'session', user))
      localStorage.removeItem(STORAGE_KEY)
      setUserId(null)
    },
    switchRole: (role) => {
      const email = DEMO_ACCOUNTS.find((a) => a.role === role)?.email
      const next = state.users.find((u) => u.email === email && u.isActive)
      if (next) signIn(next)
    },
  }

  return (
    <AuthContext.Provider value={value}>
      <DataContext.Provider value={data}>{children}</DataContext.Provider>
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

/** The signed-in user. Only for pages behind the login. */
export function useUser() {
  const { user } = useAuth()
  if (!user) throw new Error('useUser needs a signed-in user')
  return {
    user,
    role: user.role,
    canEdit: (section: Section) => canEdit(user.role, section),
    canView: (section: Section) => canView(user.role, section),
  }
}

/** Everything the signed-in user may see, plus the calculated balances. */
export function useData() {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData needs a signed-in user')
  return data
}
