import { Link } from 'react-router-dom'
import { Vote as VoteIcon } from 'lucide-react'
import { EmptyState, PageHeader, StatusBadge } from '../components/common/page'
import { VoteButtons } from '../components/common/voting'
import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useData } from '../contexts/AuthContext'
import { MAJORITY, MEETING_STATUS, VOTE } from '../lib/labels'
import { isVotingOpen } from '../lib/operations'
import { byNumber, formatDateTime, formatPercent } from '../lib/utils'

export function Voting() {
  const { meetings, apartments, votes } = useData()
  const sorted = [...meetings].sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
  const open = sorted.filter((m) => isVotingOpen(m) && m.agendaItems.some((a) => a.type === 'vote'))
  const past = sorted.filter((m) => m.status === 'completed' && m.decisions.length > 0)

  return (
    <div className="space-y-6">
      <PageHeader title="Гласувания" description="Гласът тежи според идеалните части на имота. Можете да го промените, докато събранието не приключи." />
      {open.length === 0 && <Card><EmptyState icon={VoteIcon} title="В момента няма отворени гласувания." /></Card>}
      {open.map((meeting) => (
        <Card key={meeting.id}>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2"><CardTitle><Link to={`/meetings/${meeting.id}`} className="hover:underline">{meeting.title}</Link></CardTitle><StatusBadge status={MEETING_STATUS[meeting.status]} /></div>
            <p className="text-sm text-muted-foreground">{formatDateTime(meeting.scheduledAt)}, {meeting.location}</p>
          </CardHeader>
          <CardContent className="divide-y">
            {meeting.agendaItems.filter((a) => a.type === 'vote').map((item) => (
              <div key={item.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div>
                  <h2 className="font-medium">{item.title}</h2>
                  {item.description && <p className="mt-1 text-sm">{item.description}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">Приема се с: {MAJORITY[item.majority].toLowerCase()}</p>
                </div>
                {apartments.filter((a) => a.buildingId === meeting.buildingId).sort(byNumber).map((a) => (
                  <div key={a.id} className="flex flex-col justify-between gap-2 text-sm sm:flex-row sm:items-center">
                    <span>Ап. {a.number} <span className="text-muted-foreground">({formatPercent(a.idealParts)} идеални части)</span></span>
                    <VoteButtons meetingId={meeting.id} itemId={item.id} apartmentId={a.id} apartmentNumber={a.number} />
                  </div>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
      {past.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Приключили гласувания</CardTitle></CardHeader>
          <CardContent><ul className="divide-y text-sm">
            {past.flatMap((meeting) => meeting.decisions.map((d) => {
              const own = votes.filter((v) => v.agendaItemId === d.agendaItemId).map((v) => `ап. ${apartments.find((a) => a.id === v.apartmentId)?.number}: ${VOTE[v.choice].toLowerCase()}`)
              return (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span><span className="font-medium">{d.title}</span><span className="block text-xs text-muted-foreground">{meeting.title}. {own.length ? `Вашият глас: ${own.join(', ')}` : 'Не сте гласували.'}</span></span>
                  <Badge variant={d.passed ? 'success' : 'secondary'}>{d.passed ? 'Прието' : 'Не е прието'}</Badge>
                </li>
              )
            }))}
          </ul></CardContent>
        </Card>
      )}
    </div>
  )
}
