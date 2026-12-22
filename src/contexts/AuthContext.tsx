import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import type { User, UserRole } from '../types/entities'
import type { DemoAccount } from '../types/auth'
import { DEMO_ACCOUNTS, ROLE_PERMISSIONS } from '../types/auth'
import { dataService } from '../lib/data-service'

interface AuthContextType {
  user: User | null
  role: UserRole | null
  permissions: string[]
  navigation: string[]
  isAuthenticated: boolean
  isLoading: boolean
  unreadNotifications: number
  theme: 'light' | 'dark'
  toggleTheme: () => void
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  switchRole: (role: UserRole) => void
  hasPermission: (permission: string) => boolean
  canAccessBuilding: (buildingId: string) => boolean
  getAvailableBuildings: () => string[]
}

const AuthContext = createContext<AuthContextType | null>(null)

const STORAGE_KEY = 'smartvhod-auth'

interface StoredAuth {
  userId: string
  role: UserRole
  buildingIds: string[]
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [buildings, setBuildings] = useState<string[]>([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')

  const toggleTheme = useCallback(() => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light')
  }, [])

  const hasPermission = useCallback(
    (permission: string) => {
      return permissions?.includes(permission) === true || permissions?.includes('*') === true
    },
    [permissions]
  )

  const canAccessBuilding = useCallback(
    (buildingId: string) => {
      if (role === 'system_admin') return true
      return buildings.includes(buildingId)
    },
    [role, buildings]
  )

  const getAvailableBuildings = useCallback(() => {
    if (role === 'system_admin') {
      return dataService.getBuildings().map((b) => b.id)
    }
    return buildings
  }, [role, buildings])

  const loadStoredAuth = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const auth: StoredAuth = JSON.parse(stored)
        const userData = dataService.getUser(auth.userId)
        if (userData) {
          setUser(userData)
          setRole(auth.role)
          setPermissions((ROLE_PERMISSIONS[auth.role] ?? []) as string[])
          setBuildings(auth.buildingIds ?? [])
        }
      }
    } catch (e) {
      console.warn('Failed to load auth from storage:', e)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    dataService.initialize()
    loadStoredAuth()
  }, [loadStoredAuth])

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    // Find demo account
    const demoAccount = DEMO_ACCOUNTS.find((acc) => acc.email === email && acc.password === password)
    if (!demoAccount) {
      return { success: false, error: 'Невалидни имейл или парола' }
    }

    // Get or create user
    let userData = dataService.getUserByEmail(email)
    if (!userData) {
      userData = dataService.createUser({
        email: demoAccount.email,
        name: demoAccount.name,
        role: demoAccount.role,
        buildingIds: demoAccount.buildingIds,
      })
    }

    // Store auth
    const auth: StoredAuth = {
      userId: userData.id,
      role: demoAccount.role,
      buildingIds: demoAccount.buildingIds ?? [],
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))

    setUser(userData)
    setRole(demoAccount.role)
    setPermissions((ROLE_PERMISSIONS[demoAccount.role] ?? []) as string[])
    setBuildings(demoAccount.buildingIds ?? [])

    return { success: true }
  }

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setUser(null)
    setRole(null)
    setPermissions([])
    setBuildings([])
  }, [])

  const switchRole = useCallback((newRole: UserRole) => {
    if (!user) return

    const demoAccount = DEMO_ACCOUNTS.find((acc) => acc.role === newRole)
    if (!demoAccount) return

    const auth: StoredAuth = {
      userId: user.id,
      role: newRole,
      buildingIds: demoAccount.buildingIds ?? [],
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))

    setRole(newRole)
    setPermissions((ROLE_PERMISSIONS[newRole] ?? []) as string[])
    setBuildings(demoAccount.buildingIds ?? [])
  }, [user])

  const value: AuthContextType = {
    user,
    role,
    permissions,
    navigation: [],
    isAuthenticated: !!user,
    isLoading,
    unreadNotifications,
    theme,
    toggleTheme,
    login,
    logout,
    switchRole,
    hasPermission,
    canAccessBuilding,
    getAvailableBuildings,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}