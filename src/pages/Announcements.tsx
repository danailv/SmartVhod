import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, Check, Pencil, Pin, Plus, Trash2 } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, SearchInput, StatusBadge, Toolbar } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { ANNOUNCEMENT_TYPE, ROLE, optionsOf } from '../lib/labels'
import { deleteAnnouncement, markAnnouncementsRead } from '../lib/operations'
import { run } from '../lib/run'
import { cn, formatDate, matches } from '../lib/utils'
import type { Announcement } from '../types/entities'

export function Announcements() {
  const { announcements, buildings } = useData()
  const { user, canEdit } = useUser()
  const editable = canEdit('announcements')
  const confirm = useConfirm()
  const target = useLocation().hash.slice(1)
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [type, setType] = useState('')
  const rows = announcements
    .filter((a) => matches(query, a.title, a.content) && (!building || a.buildingId === building) && (!type || a.type === type))
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.publishAt.localeCompare(a.publishAt))

  useEffect(() => { if (target) document.getElementById(target)?.scrollIntoView({ block: 'center' }) }, [target])

  const remove = async (a: Announcement) => {
    if (await confirm({ title: `Изтриване на „${a.title}“?`, confirmLabel: 'Изтрий', destructive: true }) !== undefined) run((tx) => deleteAnnouncement(tx, a.id), 'Обявлението е изтрито')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Обявления" actions={editable && <Button asChild><Link to="/announcements/new"><Plus /> Ново обявление</Link></Button>} />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Търсене в обявленията" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Вид" all="Всички видове" options={optionsOf(ANNOUNCEMENT_TYPE)} value={type} onChange={setType} />
      </Toolbar>
      {rows.length === 0 && <Card><EmptyState icon={Bell} title="Няма обявления." /></Card>}
      <div className="space-y-4">
        {rows.map((a) => {
          const unread = !a.readBy.includes(user.id)
          const expired = a.expiresAt && a.expiresAt < new Date().toISOString()
          return (
            <Card key={a.id} id={a.id} className={cn(target === a.id && 'ring-2 ring-ring')}>
              <CardContent className="space-y-3 pt-4 sm:pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {a.isPinned && <Pin className="h-4 w-4 text-muted-foreground" aria-label="Закачено" />}
                      <h2 className="font-semibold">{a.title}</h2>
                      <StatusBadge status={ANNOUNCEMENT_TYPE[a.type]} />
                      {unread && <Badge>Ново</Badge>}
                      {expired && <Badge variant="outline">Изтекло</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.authorName}, {formatDate(a.publishAt)}, {buildings.find((b) => b.id === a.buildingId)?.name}
                      {editable && `. До: ${a.targetRoles.length ? a.targetRoles.map((r) => ROLE[r]).join(', ') : 'всички'}`}
                    </p>
                  </div>
                  {editable && (
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" asChild><Link to={`/announcements/${a.id}/edit`} aria-label={`Редакция на ${a.title}`}><Pencil /></Link></Button>
                      <Button variant="ghost" size="icon" onClick={() => remove(a)} aria-label={`Изтрий ${a.title}`}><Trash2 /></Button>
                    </div>
                  )}
                </div>
                <p className="whitespace-pre-line text-sm">{a.content}</p>
                {unread && <Button variant="outline" size="sm" onClick={() => run((tx) => markAnnouncementsRead(tx, [a.id]))}><Check /> Прочетох</Button>}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
