import { lazy, Suspense, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useUser } from '../../contexts/AuthContext'
import { homePath } from '../../lib/permissions'
import { cn } from '../../lib/utils'
import { InstallHint } from '../common/install'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { Spinner } from './Spinner'

const AdminWindow = lazy(() => import('../common/admin-window').then((module) => ({ default: module.AdminWindow })))

const COLLAPSED_KEY = 'smartvhod-sidebar'

export function PageLayout() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const { role, canEdit } = useUser()
  const isAdmin = canEdit('users')
  const toggle = () => {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? 'open' : 'collapsed')
    setCollapsed(!collapsed)
  }

  return (
    <div className="min-h-screen">
      <Sidebar collapsed={collapsed} onToggle={toggle} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} onAdmin={isAdmin ? () => setAdminOpen(true) : undefined} />
      <div className={cn('transition-[margin] duration-200', collapsed ? 'lg:ml-16' : 'lg:ml-64')}>
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-7xl p-4 lg:p-6">
          {pathname === homePath(role) && <InstallHint />}
          {/* A new key per page, so edit forms never keep the previous record */}
          <Suspense key={pathname} fallback={<Spinner />}><Outlet /></Suspense>
        </main>
      </div>
      {isAdmin && adminOpen && <Suspense fallback={null}><AdminWindow onClose={() => setAdminOpen(false)} /></Suspense>}
    </div>
  )
}
