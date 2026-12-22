import React, { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { Breadcrumbs } from './Breadcrumbs'
import { cn } from '../../lib/utils'
import { Toaster } from '../ui/toaster'

interface PageLayoutProps {
  children?: React.ReactNode
  className?: string
  showBreadcrumbs?: boolean
}

export function PageLayout({ className, showBreadcrumbs = true }: PageLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className={cn('min-h-screen bg-background', className)}>
      <Sidebar />
      <div
        className={cn(
          'transition-all duration-200 lg:ml-64',
          sidebarOpen ? 'lg:ml-16' : ''
        )}
      >
        <TopBar onMenuClick={() => setSidebarOpen(true)} />
        <main className="p-4 lg:p-6" id="main-content" role="main">
          {showBreadcrumbs && <Breadcrumbs />}
          <div className="mt-4 lg:mt-6">
            <Outlet />
          </div>
        </main>
      </div>
      <Toaster />
    </div>
  )
}

export function BlankLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {children}
      </div>
      <Toaster />
    </div>
  )
}