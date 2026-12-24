import { useNavigate } from 'react-router-dom'
import { Bell, LogOut, Menu, Moon, Settings, Sun, User } from 'lucide-react'
import { useAuth, useData, useUser } from '../../contexts/AuthContext'
import { ROLE } from '../../lib/labels'
import { markAnnouncementsRead } from '../../lib/operations'
import { run } from '../../lib/run'
import { useTheme } from '../../lib/theme'
import { cn, formatDate } from '../../lib/utils'
import { Button } from '../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { GlobalSearch } from './GlobalSearch'

export function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { logout } = useAuth()
  const { user, role, canView } = useUser()
  const { announcements } = useData()
  const { dark, setDark } = useTheme()
  const navigate = useNavigate()
  const recent = [...announcements].sort((a, b) => b.publishAt.localeCompare(a.publishAt)).slice(0, 5)
  const unread = announcements.filter((a) => !a.readBy.includes(user.id))

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card px-4 lg:px-6">
      <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" onClick={onMenuClick} aria-label="Отвори менюто"><Menu /></Button>
      <GlobalSearch />
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {canView('announcements') && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative" aria-label={`Известия, ${unread.length} непрочетени`}>
                <Bell />
                {unread.length > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
                    {unread.length}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
              <DropdownMenuLabel>Известия</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {recent.length === 0 && <p className="p-3 text-sm text-muted-foreground">Няма известия.</p>}
              {recent.map((a) => {
                const isUnread = !a.readBy.includes(user.id)
                return (
                  <DropdownMenuItem
                    key={a.id}
                    className="flex-col items-start gap-0.5"
                    onSelect={() => {
                      if (isUnread) run((tx) => markAnnouncementsRead(tx, [a.id]))
                      navigate(`/announcements#${a.id}`)
                    }}
                  >
                    <span className={cn('flex w-full items-center gap-2', isUnread && 'font-semibold')}>
                      {isUnread && <span className="h-2 w-2 shrink-0 rounded-full bg-info" aria-label="Непрочетено" />}
                      <span className="truncate">{a.title}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDate(a.publishAt)}</span>
                  </DropdownMenuItem>
                )
              })}
              <DropdownMenuSeparator />
              {unread.length > 0 && (
                <DropdownMenuItem onSelect={() => run((tx) => markAnnouncementsRead(tx, unread.map((a) => a.id)))}>Маркирай всички като прочетени</DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => navigate('/announcements')}>Всички обявления</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button variant="ghost" size="icon" onClick={() => setDark(!dark)} aria-label={dark ? 'Светла тема' : 'Тъмна тема'}>{dark ? <Sun /> : <Moon />}</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full" aria-label="Потребителско меню">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">{user.name.charAt(0)}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              {user.name}
              <span className="block text-xs font-normal text-muted-foreground">{ROLE[role]}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/profile')}><User className="mr-2 h-4 w-4" /> Профил</DropdownMenuItem>
            {canView('settings') && <DropdownMenuItem onSelect={() => navigate('/settings')}><Settings className="mr-2 h-4 w-4" /> Настройки</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={logout}><LogOut className="mr-2 h-4 w-4" /> Изход</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
