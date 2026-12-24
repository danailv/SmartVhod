import { useState, type ComponentType, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react'
import type { BadgeVariant } from '../../lib/labels'
import { cn } from '../../lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardContent } from '../ui/card'
import { Input } from '../ui/input'

type Icon = ComponentType<{ className?: string }>

export function PageHeader({ title, description, back, actions, badge }: {
  title: string
  description?: ReactNode
  back?: string
  actions?: ReactNode
  badge?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        {back && (
          <Button variant="ghost" size="icon" className="-ml-2 -mt-1 shrink-0" asChild>
            <Link to={back} aria-label="Назад"><ArrowLeft /></Link>
          </Button>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {badge}
          </div>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon: IconComponent = Inbox, title, children }: { icon?: Icon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center text-sm text-muted-foreground">
      <IconComponent className="h-10 w-10 opacity-40" />
      <p>{title}</p>
      {children}
    </div>
  )
}

/** Shown when a link points to a record that is gone or not allowed */
export function NotFoundCard({ back, title = 'Записът не е намерен' }: { back: string; title?: string }) {
  return (
    <Card>
      <EmptyState title={title}>
        <Button variant="outline" asChild><Link to={back}>Назад</Link></Button>
      </EmptyState>
    </Card>
  )
}

export function StatCard({ label, value, hint, icon: IconComponent, to, tone }: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon: Icon
  to?: string
  tone?: 'good' | 'bad'
}) {
  const card = (
    <Card className={cn('h-full', to && 'transition-colors hover:border-primary/50')}>
      <CardContent className="p-4 sm:p-5 sm:pt-5">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{label}</span>
          <IconComponent className="h-4 w-4 shrink-0" />
        </div>
        <p className={cn('mt-2 text-xl font-semibold tabular-nums', tone === 'good' && 'text-success', tone === 'bad' && 'text-destructive')}>{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
  return to ? <Link to={to} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-ring">{card}</Link> : card
}

export function StatusBadge({ status }: { status: { label: string; variant: BadgeVariant } }) {
  return <Badge variant={status.variant}>{status.label}</Badge>
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input type="search" className="pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>
}

const PAGE_SIZE = 20

/** Shows one page of rows. Render `pager` under the list. */
export function usePagination<T>(rows: T[]) {
  const [page, setPage] = useState(1)
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  // Filters can shorten the list, so never stay past the end
  const current = Math.min(page, pageCount)
  const start = (current - 1) * PAGE_SIZE
  const pager = rows.length > PAGE_SIZE && (
    <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
      <span>{start + 1}–{Math.min(start + PAGE_SIZE, rows.length)} от {rows.length}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Предишна страница"><ChevronLeft /></Button>
        <span>{current} / {pageCount}</span>
        <Button variant="outline" size="sm" disabled={current === pageCount} onClick={() => setPage(current + 1)} aria-label="Следваща страница"><ChevronRight /></Button>
      </div>
    </div>
  )
  return { rows: rows.slice(start, start + PAGE_SIZE), pager }
}

export function DetailList({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 break-words font-medium">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
