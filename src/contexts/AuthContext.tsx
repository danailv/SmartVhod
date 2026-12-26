import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import type { AppState, User } from '../types/entities'
import { canEdit, canView, type Section } from '../lib/permissions'
import { monthlyFees } from '../lib/operations'
import { getLedger, newFees, type Ledger } from '../lib/selectors'
import { currentPeriod } from '../lib/utils'
import { getSession, subscribe, type Session } from '../lib/session'

interface AuthContextType {
  session: Session
  user: User | null
}

const AuthContext = createContext<AuthContextType | null>(null)
const DataContext = createContext<(AppState & { ledger: Ledger }) | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSession)
  const auth = useMemo(() => ({ session, user: session.status === 'ready' ? session.state.users.find((u) => u.id === session.userId) ?? null : null }), [session])
  // The server already removed everything this user may not see
  const data = useMemo(() => (session.status === 'ready' ? { ...session.state, ledger: getLedger(session.state) } : null), [session])
  return (
    <AuthContext.Provider value={auth}>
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

/** Whether an email service is set up on the server */
export function useSendsEmails() {
  const { session } = useAuth()
  return session.status === 'ready' && session.sendsEmails
}

/** This month's fees that still wait to be charged, also automatic ones that could not be calculated. Empty for people who cannot charge them. */
export function useWaitingFees() {
  const data = useData()
  const { canEdit } = useUser()
  const building = data.buildings[0]
  if (!building || !canEdit('assessments')) return []
  return monthlyFees(data, building.id, currentPeriod()).filter((fee) => (!fee.problem || fee.isAutomatic) && !fee.wasCancelled)
}

/** Fees that were sent to the signed-in owner since they last looked */
export function useNewFees() {
  const data = useData()
  return newFees(data, data.ledger, useUser().user)
}

/** Everything the signed-in user may see, plus the calculated balances. */
export function useData() {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData needs a signed-in user')
  return data
}
