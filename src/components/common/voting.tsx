import type { AgendaItem, Meeting, VoteChoice } from '../../types/entities'
import { useData } from '../../contexts/AuthContext'
import { MAJORITY, VOTE, optionsOf } from '../../lib/labels'
import { castVote } from '../../lib/operations'
import { run } from '../../lib/run'
import { voteResult } from '../../lib/selectors'
import { cn, formatPercent } from '../../lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'

const COLOR: Record<VoteChoice, string> = { for: 'bg-success', against: 'bg-destructive', abstain: 'bg-muted-foreground' }

/** Pressing a choice records the vote. The last choice counts while voting is open. */
export function VoteButtons({ meetingId, itemId, apartmentId, apartmentNumber }: { meetingId: string; itemId: string; apartmentId: string; apartmentNumber: string }) {
  const { votes } = useData()
  const current = votes.find((v) => v.agendaItemId === itemId && v.apartmentId === apartmentId)?.choice
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={`Глас на ап. ${apartmentNumber}`}>
      {optionsOf(VOTE).map((option) => (
        <Button
          key={option.value}
          size="sm"
          variant={current === option.value ? 'default' : 'outline'}
          aria-pressed={current === option.value}
          onClick={() => current !== option.value && run((tx) => castVote(tx, meetingId, itemId, apartmentId, option.value), `Ап. ${apartmentNumber}: ${option.label.toLowerCase()}`)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

export function VoteTally({ meeting, item }: { meeting: Meeting; item: AgendaItem }) {
  const { votes } = useData()
  const result = voteResult(meeting, item, votes.filter((v) => v.meetingId === meeting.id))
  return (
    <div className="space-y-2 text-sm">
      <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {(['for', 'against', 'abstain'] as const).map((c) => <div key={c} className={COLOR[c]} style={{ width: `${result[c]}%` }} />)}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {(['for', 'against', 'abstain'] as const).map((c) => (
          <span key={c} className="flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', COLOR[c])} aria-hidden="true" />{VOTE[c]} {formatPercent(result[c])}</span>
        ))}
        <span className="text-muted-foreground">Гласували: {result.count}. Приема се с: {MAJORITY[item.majority].toLowerCase()}.</span>
        {meeting.status === 'in_progress' && result.count > 0 && <Badge variant={result.passed ? 'success' : 'secondary'}>{result.passed ? 'Има мнозинство' : 'Няма мнозинство'}</Badge>}
      </div>
    </div>
  )
}
