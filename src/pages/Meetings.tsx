import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, MapPin, Plus } from 'lucide-react'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, StatusBadge, Toolbar } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { MEETING_STATUS, MEETING_TYPE, optionsOf } from '../lib/labels'
import { formatDateTime } from '../lib/utils'

export function Meetings() {
  const { meetings, buildings } = useData()
  const { canEdit } = useUser()
  const [building, setBuilding] = useState('')
  const [status, setStatus] = useState('')
  const rows = meetings.filter((m) => (!building || m.buildingId === building) && (!status || m.status === status)).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))

  return (
    <div className="space-y-6">
      <PageHeader title="Общи събрания" actions={canEdit('meetings') && <Button asChild><Link to="/meetings/new"><Plus /> Ново събрание</Link></Button>} />
      <Toolbar>
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(MEETING_STATUS)} value={status} onChange={setStatus} />
      </Toolbar>
      {rows.length === 0 && <Card><EmptyState icon={Calendar} title="Няма събрания, които отговарят на филтрите." /></Card>}
      <div className="space-y-3">
        {rows.map((m) => (
          <Link key={m.id} to={`/meetings/${m.id}`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
            <Card className="transition-colors hover:border-primary/50">
              <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between sm:pt-6">
                <div>
                  <h2 className="font-semibold">{m.title}</h2>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" aria-hidden="true" />{formatDateTime(m.scheduledAt)}</span>
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{m.location}</span>
                    <span>{MEETING_TYPE[m.meetingType]}, {buildings.find((b) => b.id === m.buildingId)?.name}</span>
                  </p>
                </div>
                <StatusBadge status={MEETING_STATUS[m.status]} />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
