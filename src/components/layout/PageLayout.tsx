import { Suspense, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { cn } from '../../lib/utils'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { Spinner } from './Spinner'

const COLLAPSED_KEY = 'smartvhod-sidebar'

export function PageLayout() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const toggle = () => {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? 'open' : 'collapsed')
    setCollapsed(!collapsed)
  }

  return (
    <div className="min-h-screen">
      <Sidebar collapsed={collapsed} onToggle={toggle} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className={cn('transition-[margin] duration-200', collapsed ? 'lg:ml-16' : 'lg:ml-64')}>
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-7xl p-4 lg:p-6">
          {/* A new key per page, so edit forms never keep the previous record */}
          <Suspense key={pathname} fallback={<Spinner />}><Outlet /></Suspense>
        </main>
      </div>
    </div>
  )
}
