import React, { useState } from 'react'
import { Link, useLocation, NavLink } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Building2, Home, Users, DollarSign, FileText, Calendar, Bell, Settings, LogOut, Menu, X, Building, Shield, Receipt, ClipboardList, BarChart3, AlertTriangle, FileSearch, MessageSquare, Gavel } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  children?: NavItem[]
  permission?: string
}

const NAV_ITEMS: Record<string, NavItem[]> = {
  system_admin: [
    { label: 'Общ преглед', href: '/dashboard', icon: Home },
    { label: 'Сгради', href: '/buildings', icon: Building2, permission: 'buildings.view' },
    { label: 'Потребители', href: '/users', icon: Users, permission: 'users.manage' },
    { label: 'Настройки', href: '/settings', icon: Settings, permission: 'settings.manage' },
    { label: 'Аудит', href: '/audit', icon: Shield, permission: 'audit.view' },
  ],
  property_manager: [
    { label: 'Общ преглед', href: '/dashboard', icon: Home },
    { label: 'Сгради', href: '/buildings', icon: Building2, permission: 'buildings.view' },
    { label: 'Апартаменти', href: '/apartments', icon: Building, permission: 'apartments.view' },
    { label: 'Собственици', href: '/owners', icon: Users, permission: 'owners.view' },
    { label: 'Наемници', href: '/residents', icon: Users, permission: 'residents.view' },
    { label: 'Вноси', href: '/fees', icon: DollarSign, permission: 'fees.manage' },
    { label: 'Начисления', href: '/assessments', icon: Receipt, permission: 'assessments.manage' },
    { label: 'Плащания', href: '/payments', icon: DollarSign, permission: 'payments.manage' },
    { label: 'Разходи', href: '/expenses', icon: DollarSign, permission: 'expenses.manage' },
    { label: 'Фондове', href: '/funds', icon: BarChart3, permission: 'funds.manage' },
    { label: 'Събрания', href: '/meetings', icon: Calendar, permission: 'meetings.manage' },
    { label: 'Обявления', href: '/announcements', icon: Bell, permission: 'announcements.manage' },
    { label: 'Сигнали', href: '/complaints', icon: AlertTriangle, permission: 'complaints.manage' },
    { label: 'Документи', href: '/documents', icon: FileSearch, permission: 'documents.manage' },
    { label: 'Отчети', href: '/reports', icon: FileText, permission: 'reports.view' },
    { label: 'Настройки', href: '/settings', icon: Settings, permission: 'settings.manage' },
  ],
  cashier: [
    { label: 'Общ преглед', href: '/dashboard', icon: Home },
    { label: 'Плащания', href: '/payments', icon: DollarSign, permission: 'payments.manage' },
    { label: 'Разходи', href: '/expenses', icon: DollarSign, permission: 'expenses.manage' },
    { label: 'Касови сметки', href: '/accounts', icon: Building, permission: 'accounts.view' },
    { label: 'Отчети', href: '/reports', icon: FileText, permission: 'reports.view' },
  ],
  board_member: [
    { label: 'Общ преглед', href: '/dashboard', icon: Home },
    { label: 'Сгради', href: '/buildings', icon: Building2, permission: 'buildings.view' },
    { label: 'Вноси', href: '/fees', icon: DollarSign, permission: 'fees.view' },
    { label: 'Начисления', href: '/assessments', icon: Receipt, permission: 'assessments.view' },
    { label: 'Плащания', href: '/payments', icon: DollarSign, permission: 'payments.view' },
    { label: 'Разходи', href: '/expenses', icon: DollarSign, permission: 'expenses.view' },
    { label: 'Фондове', href: '/funds', icon: BarChart3, permission: 'funds.view' },
    { label: 'Събрания', href: '/meetings', icon: Calendar, permission: 'meetings.manage' },
    { label: 'Гласувания', href: '/voting', icon: Gavel, permission: 'voting.manage' },
    { label: 'Обявления', href: '/announcements', icon: Bell, permission: 'announcements.view' },
    { label: 'Документи', href: '/documents', icon: FileSearch, permission: 'documents.view' },
    { label: 'Отчети', href: '/reports', icon: FileText, permission: 'reports.view' },
  ],
  owner: [
    { label: 'Моят апартамент', href: '/my-apartment', icon: Home },
    { label: 'Моите вноси', href: '/my-fees', icon: DollarSign },
    { label: 'Моите плащания', href: '/my-payments', icon: Receipt },
    { label: 'Събрания', href: '/meetings', icon: Calendar },
    { label: 'Гласувания', href: '/voting', icon: Gavel },
    { label: 'Обявления', href: '/announcements', icon: Bell },
    { label: 'Сигнали', href: '/complaints', icon: AlertTriangle },
    { label: 'Документи', href: '/documents', icon: FileSearch },
  ],
  resident: [
    { label: 'Моят апартамент', href: '/my-apartment', icon: Home },
    { label: 'Обявления', href: '/announcements', icon: Bell },
    { label: 'Сигнали', href: '/complaints', icon: AlertTriangle },
    { label: 'Документи', href: '/documents', icon: FileSearch },
  ],
  auditor: [
    { label: 'Общ преглед', href: '/dashboard', icon: Home },
    { label: 'Сгради', href: '/buildings', icon: Building2, permission: 'buildings.view' },
    { label: 'Вноси', href: '/fees', icon: DollarSign, permission: 'fees.view' },
    { label: 'Начисления', href: '/assessments', icon: Receipt, permission: 'assessments.view' },
    { label: 'Плащания', href: '/payments', icon: DollarSign, permission: 'payments.view' },
    { label: 'Разходи', href: '/expenses', icon: DollarSign, permission: 'expenses.view' },
    { label: 'Фондове', href: '/funds', icon: BarChart3, permission: 'funds.view' },
    { label: 'Събрания', href: '/meetings', icon: Calendar, permission: 'meetings.view' },
    { label: 'Документи', href: '/documents', icon: FileSearch, permission: 'documents.view' },
    { label: 'Отчети', href: '/reports', icon: FileText, permission: 'reports.view' },
    { label: 'Аудит', href: '/audit', icon: Shield, permission: 'audit.view' },
  ],
}

export function Sidebar() {
  const { role, user, logout, switchRole, navigation } = useAuth()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = role ? (NAV_ITEMS[role] || []) : []

  const filteredNavItems = navItems.filter((item) => {
    if (!item.permission) return true
    // Check if user has permission - simplified for now
    return true
  })

  const toggleSidebar = () => setCollapsed(!collapsed)

  if (!user || !role) return null

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 z-50 h-screen bg-card border-r border-border transition-all duration-200 flex flex-col',
          collapsed ? 'w-16' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
        aria-label="Главно меню"
      >
        {/* Header */}
        <div className={cn('flex items-center justify-between h-16 px-4 border-b border-border', collapsed && 'justify-center')}>
          {!collapsed && (
            <Link to="/dashboard" className="flex items-center gap-2" aria-label="SmartVhod - Начало">
              <Building2 className="h-8 w-8 text-primary" aria-hidden="true" />
              <span className="font-bold text-xl text-foreground">SmartVhod</span>
            </Link>
          )}
          {collapsed && (
            <Link to="/dashboard" className="flex items-center justify-center" aria-label="SmartVhod - Начало">
              <Building2 className="h-8 w-8 text-primary" aria-hidden="true" />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className={cn('lg:hidden', collapsed && 'hidden')}
            onClick={() => setMobileOpen(false)}
            aria-label="Затвори меню"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-2" aria-label="Навигация">
          <ul className="space-y-1" role="list">
            {filteredNavItems.map((item) => (
              <li key={item.href}>
                <NavLink
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      'hover:bg-accent hover:text-accent-foreground',
                      isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                      collapsed && 'justify-center'
                    )
                  }
                  title={collapsed ? item.label : undefined}
                  aria-current={location.pathname === item.href ? 'page' : undefined}
                >
                  <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {!collapsed && <span>{item.label}</span>}
                  {item.badge && !collapsed && (
                    <Badge variant="default" className="ml-auto px-2 py-0.5 text-xs">
                      {item.badge}
                    </Badge>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Footer - User menu */}
        <div className={cn('p-4 border-t border-border', collapsed && 'items-center')}>
          <div className="flex items-center gap-3">
            <div className={cn('h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium', collapsed && 'mx-auto')}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
                <p className="text-xs text-muted-foreground truncate capitalize">{role}</p>
              </div>
            )}
          </div>
          {!collapsed && (
            <div className="mt-3 space-y-1">
              <select
                className="w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                value={role || ''}
                onChange={(e) => switchRole(e.target.value as any)}
                aria-label="Смени роля"
              >
                {Object.entries(NAV_ITEMS).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value[0]?.label || key}
                  </option>
                ))}
              </select>
              <Button variant="outline" className="w-full justify-start gap-2" onClick={logout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Изход</span>
              </Button>
            </div>
          )}
        </div>

        {/* Collapse button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute -right-2 top-1/2 -translate-y-1/2 lg:hidden"
          onClick={toggleSidebar}
          aria-label={collapsed ? 'Разгъни меню' : 'Сгъни меню'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </aside>

      {/* Desktop toggle button */}
      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:flex fixed left-64 top-4 z-40 transition-all duration-200"
        style={{ left: collapsed ? '4rem' : '16rem' }}
        onClick={toggleSidebar}
        aria-label={collapsed ? 'Разгъни меню' : 'Сгъни меню'}
        aria-expanded={!collapsed}
      >
        {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </Button>

      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden fixed top-4 left-4 z-50"
        onClick={() => setMobileOpen(true)}
        aria-label="Отвори меню"
      >
        <Menu className="h-6 w-6" aria-hidden="true" />
      </Button>
    </>
  )
}