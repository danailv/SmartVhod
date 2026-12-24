import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { MessageSquareWarning, Plus } from 'lucide-react'
import { z } from 'zod'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { FormDialog, FormSelect, FormTextarea } from '../components/common/form'
import { EmptyState, PageHeader, SearchInput, StatusBadge, Toolbar } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { COMPLAINT_CATEGORY, COMPLAINT_PRIORITY, COMPLAINT_STATUS, optionsOf } from '../lib/labels'
import { updateComplaint } from '../lib/operations'
import { run } from '../lib/run'
import { cn, formatDate, matches } from '../lib/utils'
import type { Complaint } from '../types/entities'

export function Complaints() {
  const { complaints, apartments, buildings } = useData()
  const { canEdit } = useUser()
  const target = useLocation().hash.slice(1)
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [editing, setEditing] = useState<Complaint>()
  const rows = complaints
    .filter((c) => matches(query, c.title, c.description, c.reporterName) && (!building || c.buildingId === building) && (!status || c.status === status) && (!category || c.category === category))
    // A complaint opened from a link comes first
    .sort((a, b) => Number(b.id === target) - Number(a.id === target) || b.createdAt.localeCompare(a.createdAt))

  return (
    <div className="space-y-6">
      <PageHeader title="Сигнали" actions={<Button asChild><Link to="/complaints/new"><Plus /> Нов сигнал</Link></Button>} />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Търсене в сигналите" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(COMPLAINT_STATUS)} value={status} onChange={setStatus} />
        <FilterSelect label="Категория" all="Всички категории" options={optionsOf(COMPLAINT_CATEGORY)} value={category} onChange={setCategory} />
      </Toolbar>
      {rows.length === 0 && <Card><EmptyState icon={MessageSquareWarning} title="Няма сигнали." /></Card>}
      <div className="space-y-4">
        {rows.map((c) => (
          <Card key={c.id} className={cn(target === c.id && 'ring-2 ring-ring')}><CardContent className="space-y-3 pt-4 sm:pt-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{c.title}</h2><StatusBadge status={COMPLAINT_STATUS[c.status]} /></div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {COMPLAINT_CATEGORY[c.category]}, приоритет: {COMPLAINT_PRIORITY[c.priority].label.toLowerCase()}. {c.reporterName}, {formatDate(c.createdAt)}, {buildings.find((b) => b.id === c.buildingId)?.name}
                  {c.apartmentId && `, ап. ${apartments.find((a) => a.id === c.apartmentId)?.number ?? '—'}`}
                </p>
              </div>
              {canEdit('complaints') && <Button variant="outline" size="sm" className="shrink-0 self-start" onClick={() => setEditing(c)} aria-label={`Обработи ${c.title}`}>Обработи</Button>}
            </div>
            <p className="whitespace-pre-line text-sm">{c.description}</p>
            {c.resolution && <div className="rounded-md bg-muted p-3 text-sm"><p className="font-medium">Отговор{c.resolvedAt && `, ${formatDate(c.resolvedAt)}`}</p><p className="mt-1 whitespace-pre-line">{c.resolution}</p></div>}
          </CardContent></Card>
        ))}
      </div>
      {editing && <StatusDialog complaint={editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

const schema = z.object({ status: z.enum(['open', 'in_progress', 'resolved', 'rejected']), resolution: z.string().trim() })
  .refine((v) => v.status === 'open' || v.status === 'in_progress' || v.resolution, { path: ['resolution'], message: 'Опишете решението или причината за отхвърляне' })

function StatusDialog({ complaint, onClose }: { complaint: Complaint; onClose: () => void }) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { status: complaint.status, resolution: complaint.resolution ?? '' } })
  const status = useWatch({ control: form.control, name: 'status' })
  const closing = status === 'resolved' || status === 'rejected'
  return (
    <FormDialog form={form} title={complaint.title} onClose={onClose}
      onSubmit={(values) => { if (run((tx) => updateComplaint(tx, complaint.id, values.status, values.resolution), 'Сигналът е обновен').ok) onClose() }}>
      <FormSelect name="status" label="Статус" options={optionsOf(COMPLAINT_STATUS)} />
      <FormTextarea name="resolution" label={closing ? 'Отговор до подателя' : 'Отговор до подателя (по избор)'} />
    </FormDialog>
  )
}
