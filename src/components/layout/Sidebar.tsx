import { useRef } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { Building2, ChevronLeft, ChevronRight, LogOut, Wand2, X } from 'lucide-react'
import { useUser } from '../../contexts/AuthContext'
import { ROLE } from '../../lib/labels'
import { homePath, type Section } from '../../lib/permissions'
import { signOut } from '../../lib/session'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { NAVIGATION } from './navigation'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  mobileOpen: boolean
  onClose: () => void
  /** Opens the admin panel. Only the administrator has it. */
  onAdmin?: () => void
}

export function Sidebar({ collapsed, onToggle, mobileOpen, onClose, onAdmin }: SidebarProps) {
  const { user, role, canView } = useUser()
  const groups = NAVIGATION
    .map((group) => ({ ...group, items: group.items.filter((item) => canView(item.section)) }))
    .filter((group) => group.items.length > 0)
  // Ten clicks on the audit log also open the admin panel
  const auditClicks = useRef(0)
  const openAdmin = () => {
    auditClicks.current = 0
    onClose()
    onAdmin?.()
  }
  const visit = (section: Section) => {
    auditClicks.current = section === 'audit' ? auditClicks.current + 1 : 0
    if (auditClicks.current >= 10) openAdmin()
    else onClose()
  }
  // Collapsing applies to large screens. On phones the open menu always shows labels.
  const hideText = collapsed && 'lg:hidden'

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-card transition-[transform,width,visibility] duration-200 lg:visible lg:translate-x-0',
          mobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
          collapsed && 'lg:w-16'
        )}
        aria-label="Главно меню"
      >
        <div className={cn('flex h-16 shrink-0 items-center justify-between border-b px-4', collapsed && 'lg:justify-center lg:px-2')}>
          <Link to={homePath(role)} onClick={onClose} className="flex items-center gap-2" aria-label="SmartVhod, начало">
            <Building2 className="h-7 w-7 shrink-0 text-primary" aria-hidden="true" />
            <span className={cn('text-lg font-semibold', hideText)}>SmartVhod</span>
          </Link>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClose} aria-label="Затвори менюто"><X /></Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Навигация">
          {groups.map((group) => (
            <div key={group.title} className="mb-3">
              {group.title && <p className={cn('px-3 pb-1 text-xs font-medium text-muted-foreground', hideText)}>{group.title}</p>}
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      onClick={() => visit(item.section)}
                      title={collapsed ? item.label : undefined}
                      aria-label={item.label}
                      className={({ isActive }) => cn(
                        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                        collapsed && 'lg:justify-center lg:px-0'
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className={cn(hideText)}>{item.label}</span>
                    </NavLink>
                  </li>
                ))}
                {onAdmin && group.items.some((item) => item.section === 'audit') && (
                  <li>
                    <button type="button" onClick={openAdmin} title={collapsed ? 'Админ панел' : undefined} aria-label="Админ панел"
                      className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-violet-700 transition-colors hover:bg-violet-100 dark:text-violet-300 dark:hover:bg-violet-950', collapsed && 'lg:justify-center lg:px-0')}>
                      <Wand2 className="h-4 w-4 shrink-0" />
                      <span className={cn(hideText)}>Админ панел</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-2 border-t p-3">
          <div className={cn('space-y-2', hideText)}>
            <div className="px-1">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{ROLE[role]}</p>
            </div>
          </div>
          <Button variant="outline" className={cn('w-full justify-start', collapsed && 'lg:justify-center lg:px-0')} onClick={() => void signOut()} aria-label="Изход">
            <LogOut /> <span className={cn(hideText)}>Изход</span>
          </Button>
          <Button variant="ghost" className="hidden w-full text-muted-foreground lg:flex" onClick={onToggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Разгъни менюто' : 'Сгъни менюто'}>
            {collapsed ? <ChevronRight /> : <><ChevronLeft /> Сгъни</>}
          </Button>
        </div>
      </aside>
    </>
  )
}
