import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Home, Building2, Building, Users, DollarSign, Receipt, FileText, Calendar, Bell, AlertTriangle, FileSearch, Settings, Shield, BarChart3, Gavel } from 'lucide-react'
import { cn } from '../../lib/utils'

interface BreadcrumbItem {
  label: string
  href?: string
  icon?: React.ComponentType<{ className?: string }>
}

const ROUTE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: Home,
  buildings: Building2,
  apartments: Building,
  owners: Users,
  residents: Users,
  fees: DollarSign,
  assessments: Receipt,
  payments: DollarSign,
  expenses: DollarSign,
  accounts: Building,
  funds: BarChart3,
  meetings: Calendar,
  voting: Gavel,
  announcements: Bell,
  complaints: AlertTriangle,
  documents: FileSearch,
  reports: FileText,
  settings: Settings,
  audit: Shield,
  'my-apartment': Home,
  'my-fees': DollarSign,
  'my-payments': Receipt,
}

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Общ преглед',
  buildings: 'Сгради',
  apartments: 'Апартаменти',
  owners: 'Собственици',
  residents: 'Наемници',
  fees: 'Вноси',
  assessments: 'Начисления',
  payments: 'Плащания',
  expenses: 'Разходи',
  accounts: 'Касови сметки',
  funds: 'Фондове',
  meetings: 'Събрания',
  voting: 'Гласувания',
  announcements: 'Обявления',
  complaints: 'Сигнали',
  documents: 'Документи',
  reports: 'Отчети',
  settings: 'Настройки',
  audit: 'Аудит',
  'my-apartment': 'Моят апартамент',
  'my-fees': 'Моите вноси',
  'my-payments': 'Моите плащания',
  new: 'Нов',
  edit: 'Редакция',
}

export function Breadcrumbs({ className, items: customItems }: { className?: string; items?: BreadcrumbItem[] }) {
  const location = useLocation()
  const pathname = location.pathname

  // Generate breadcrumbs from pathname if not provided
  const items = customItems || generateBreadcrumbs(pathname)

  if (items.length <= 1) return null

  return (
    <nav
      className={cn('flex items-center gap-1 text-sm', className)}
      aria-label="Breadcrumb"
    >
      <ol className="flex items-center gap-1" role="list">
        {items.map((item, index) => (
          <li key={item.href || item.label} className="flex items-center gap-1">
            {index > 0 && (
              <ChevronRight
                className="h-4 w-4 text-muted-foreground flex-shrink-0"
                aria-hidden="true"
              />
            )}
            {item.href ? (
              <Link
                to={item.href}
                className={cn(
                  'flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors',
                  index === items.length - 1 && 'font-medium text-foreground'
                )}
                aria-current={index === items.length - 1 ? 'page' : undefined}
              >
                {item.icon && <item.icon className="h-4 w-4" aria-hidden="true" />}
                <span>{item.label}</span>
              </Link>
            ) : (
              <span
                className={cn(
                  'flex items-center gap-1 text-foreground font-medium',
                  item.icon && 'text-muted-foreground'
                )}
                aria-current="page"
              >
                {item.icon && <item.icon className="h-4 w-4" aria-hidden="true" />}
                <span>{item.label}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

function generateBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [
    { label: 'Начало', href: '/dashboard', icon: Home },
  ]

  // Remove leading slash and split
  const segments = pathname.split('/').filter(Boolean)

  if (segments.length === 0) {
    return [{ label: 'Общ преглед', href: '/dashboard', icon: Home }]
  }

  let currentPath = ''

  segments.forEach((segment, index) => {
    currentPath += `/${segment}`
    const isLast = index === segments.length - 1

    // Skip ID segments (UUIDs)
    if (isUUID(segment)) {
      // Get the parent route label for the detail/edit page
      const parentRoute = segments[index - 1]
      const parentLabel = parentRoute ? (ROUTE_LABELS[parentRoute] || parentRoute) : segment
      items.push({
        label: isLast ? 'Детайли' : 'Редакция',
        href: isLast ? undefined : currentPath.replace(`/${segment}`, ''),
      })
      return
    }

    // Handle 'new' segment
    if (segment === 'new') {
      const parentRoute = segments[index - 1]
      const parentLabel = parentRoute ? (ROUTE_LABELS[parentRoute] || parentRoute) : segment
      items.push({
        label: `Нов ${getSingularLabel(parentRoute || segment)}`,
        href: isLast ? undefined : currentPath.replace('/new', ''),
      })
      return
    }

    // Handle 'edit' segment
    if (segment === 'edit') {
      items.push({
        label: 'Редакция',
        href: isLast ? undefined : currentPath.replace('/edit', ''),
      })
      return
    }

    // Regular route
    const label = ROUTE_LABELS[segment] || segment
    const icon = ROUTE_ICONS[segment]
    items.push({
      label,
      href: isLast ? undefined : currentPath,
      icon,
    })
  })

  return items
}

function isUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(str)
}

function getSingularLabel(route: string): string {
  const singular: Record<string, string> = {
    buildings: 'сграда',
    apartments: 'апартамент',
    owners: 'собственик',
    residents: 'наемник',
    fees: 'взнос',
    assessments: 'начисление',
    payments: 'плащане',
    expenses: 'разход',
    accounts: 'сметка',
    funds: 'фонд',
    meetings: 'събрание',
    voting: 'гласуване',
    announcements: 'обявление',
    complaints: 'сигнал',
    documents: 'документ',
    reports: 'отчет',
  }
  return singular[route] || route
}