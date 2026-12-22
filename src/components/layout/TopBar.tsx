import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, Search, User, LogOut, ChevronDown, Building2, Moon, Sun, HelpCircle, AlertTriangle } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { Toaster } from '../ui/toaster'

interface TopBarProps {
  onMenuClick?: () => void
}

export function TopBar({ onMenuClick }: TopBarProps) {
  const { user, role, logout, unreadNotifications, theme, toggleTheme } = useAuth()
  const location = useLocation()
  const [searchQuery, setSearchQuery] = React.useState('')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      // Navigate to search results or filter current page
      console.log('Search:', searchQuery)
    }
  }

  const notifications = [
    { id: '1', title: 'Ново начисление', message: 'Начислен е месечен взнос за януари 2025', time: '10 мин.', read: false, type: 'info' },
    { id: '2', title: 'Получено плащане', message: 'Плащане от собственик на ап. 5 - 150.00 лв.', time: '1 ч.', read: false, type: 'success' },
    { id: '3', title: 'Просрочен взнос', message: 'Ап. 12 има просрочен взнос от декември', time: '3 ч.', read: true, type: 'warning' },
    { id: '4', title: 'Събрание', message: 'Годишно общо събране на 15 февруари', time: '1 ден', read: true, type: 'info' },
  ]

  const unreadCount = notifications.filter(n => !n.read).length

  return (
    <header className="sticky top-0 z-30 h-16 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
      <div className="flex h-full items-center justify-between px-4 gap-4">
        {/* Left side - Menu toggle & Page title */}
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={onMenuClick}
            aria-label="Отвори меню"
          >
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </Button>

          {/* Page title from route */}
          <div className="hidden md:block min-w-0">
            <h1 className="text-lg font-semibold text-foreground truncate">
              {getPageTitle(location.pathname)}
            </h1>
          </div>
        </div>

        {/* Center - Search (desktop only) */}
        <div className="hidden lg:flex items-center flex-1 max-w-xl">
          <form onSubmit={handleSearch} className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              placeholder="Търсене на сграда, апартамент, собственик..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm bg-input border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label="Търсене"
            />
          </form>
        </div>

        {/* Right side - Notifications, Theme, User menu */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative" aria-label="Известия">
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-xs text-destructive-foreground flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Известия</span>
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="text-xs">{unreadCount} непрочетени</Badge>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {notifications.length === 0 ? (
                <div className="py-4 text-center text-sm text-muted-foreground">Няма известия</div>
              ) : (
                notifications.map((notification) => (
                  <DropdownMenuItem
                    key={notification.id}
                    className={cn(
                      'flex flex-col items-start gap-1 p-3 hover:bg-accent',
                      !notification.read && 'bg-accent/50'
                    )}
                    onClick={() => console.log('Notification clicked', notification.id)}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm font-medium', !notification.read && 'font-bold')}>
                          {notification.title}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{notification.message}</p>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">{notification.time}</span>
                    </div>
                    {!notification.read && (
                      <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary" aria-label="Непрочетено" />
                    )}
                  </DropdownMenuItem>
                ))
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-center text-primary hover:bg-accent" onClick={() => console.log('View all')}>
                Вижте всички известия
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Светла тема' : 'Тъмна тема'}
            className="hidden sm:flex"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          {/* User menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-9 w-9 rounded-full" aria-label="Потребителско меню">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={user?.avatarUrl} alt={user?.name} />
                  <AvatarFallback>{user?.name.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="flex flex-col items-start">
                <span className="font-medium">{user?.name}</span>
                <span className="text-xs text-muted-foreground capitalize">{role}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => console.log('Profile')}>
                <User className="mr-2 h-4 w-4" aria-hidden="true" />
                Профил
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => console.log('Settings')}>
                <HelpCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                Настройки
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={logout}>
                <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                Изход
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}

function getPageTitle(pathname: string): string {
  const titles: Record<string, string> = {
    '/dashboard': 'Общ преглед',
    '/buildings': 'Сгради',
    '/buildings/new': 'Нова сграда',
    '/apartments': 'Апартаменти',
    '/apartments/new': 'Нов апартамент',
    '/owners': 'Собственици',
    '/owners/new': 'Нов собственик',
    '/residents': 'Наемници',
    '/residents/new': 'Нов наемник',
    '/fees': 'Вноси',
    '/fees/new': 'Нов взнос',
    '/assessments': 'Начисления',
    '/assessments/new': 'Ново начисление',
    '/payments': 'Плащания',
    '/payments/new': 'Ново плащане',
    '/expenses': 'Разходи',
    '/expenses/new': 'Нов разход',
    '/accounts': 'Касови сметки',
    '/funds': 'Фондове',
    '/meetings': 'Събрания',
    '/meetings/new': 'Ново събрание',
    '/voting': 'Гласувания',
    '/announcements': 'Обявления',
    '/announcements/new': 'Ново обявление',
    '/complaints': 'Сигнали',
    '/documents': 'Документи',
    '/reports': 'Отчети',
    '/settings': 'Настройки',
    '/audit': 'Аудит',
    '/my-apartment': 'Моят апартамент',
    '/my-fees': 'Моите вноси',
    '/my-payments': 'Моите плащания',
  }

  // Check for exact match first
  if (titles[pathname]) return titles[pathname]

  // Check for dynamic routes (edit pages)
  for (const [route, title] of Object.entries(titles)) {
    if (route !== '/' && pathname.startsWith(route.replace('/new', '/edit'))) {
      return `Редакция: ${title}`
    }
    if (route !== '/' && pathname.startsWith(route) && route !== '/dashboard') {
      const baseRoute = route.split('/')[1]
      if (pathname.startsWith(`/${baseRoute}/`) && !pathname.endsWith('/new')) {
        return `Детайли: ${title}`
      }
    }
  }

  return 'SmartVhod'
}