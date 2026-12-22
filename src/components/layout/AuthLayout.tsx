import React from 'react'
import { Building2 } from 'lucide-react'
import { cn } from '../../lib/utils'
import { Toaster } from '../ui/toaster'

interface AuthLayoutProps {
  children: React.ReactNode
  className?: string
}

export function AuthLayout({ children, className }: AuthLayoutProps) {
  return (
    <div className={cn('min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5 flex', className)}>
      {/* Decorative background */}
      <div className="hidden lg:fixed lg:inset-0 lg:z-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-primary/5 rounded-full blur-3xl" />
      </div>

      <main className="relative z-10 w-full max-w-md mx-auto py-12 px-4 flex items-center min-h-screen">
        <div className="w-full">
          {/* Logo */}
          <div className="text-center mb-8">
            <Link to="/dashboard" className="inline-flex items-center gap-2" aria-label="SmartVhod - Начало">
              <Building2 className="h-12 w-12 text-primary" aria-hidden="true" />
              <span className="text-3xl font-bold text-foreground">SmartVhod</span>
            </Link>
            <p className="mt-4 text-muted-foreground">Умно управление на имоти</p>
          </div>

          {/* Form card */}
          <div className="bg-card border border-border rounded-xl shadow-xl p-6 sm:p-8">
            {children}
          </div>

          {/* Footer */}
          <div className="text-center mt-6 text-sm text-muted-foreground">
            <p>Демо версия за тестване</p>
            <p className="mt-1">Използвайте един от демо акаунтите по-долу</p>
          </div>
        </div>
      </main>
      <Toaster />
    </div>
  )
}

// Need to import Link
import { Link } from 'react-router-dom'