import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Ban, Check, CheckCircle2, Megaphone, Pencil, Play, Printer, XCircle } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { DetailList, EmptyState, NotFoundCard, PageHeader, StatusBadge } from '../components/common/page'
import { VoteButtons, VoteTally } from '../components/common/voting'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Checkbox } from '../components/ui/checkbox'
import { Input } from '../components/ui/input'
import { Progress } from '../components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useUser } from '../contexts/AuthContext'
import { escapeHtml, htmlTable, printDocument } from '../lib/export'
import { MAJORITY, MEETING_STATUS, MEETING_TYPE, QUORUM } from '../lib/labels'
import { isVotingOpen } from '../lib/operations'
import { run } from '../lib/run'
import { apartmentOwnerNames, quorum, voteResult } from '../lib/selectors'
import { byNumber, formatDateTime, formatPercent } from '../lib/utils'
import type { Meeting } from '../types/entities'

export function MeetingDetail() {
  const { id = '' } = useParams()
  const data = useData()
  const { role, canEdit } = useUser()
  const confirm = useConfirm()
  const [votingItem, setVotingItem] = useState<string>()
  const meeting = data.meetings.find((m) => m.id === id)
  if (!meeting) return <NotFoundCard back="/meetings" title="Събранието не е намерено" />

  const editable = canEdit('meetings')
  // Owners and residents see the decisions, not who came and how each one voted
  const isPrivate = role === 'owner' || role === 'resident'
  const open = isVotingOpen(meeting)
  const { represented, required, reached } = quorum(meeting)
  const apartments = data.apartments.filter((a) => a.buildingId === meeting.buildingId).sort(byNumber)
  const present = apartments.filter((a) => meeting.attendance.some((x) => x.apartmentId === a.id))
  const hasVotes = data.votes.some((v) => v.meetingId === id)
  const building = data.buildings.find((b) => b.id === meeting.buildingId)

  const publish = async () => {
    if (await confirm({ title: 'Обявяване на събранието?', description: 'Собствениците ще получат покана в обявленията и ще могат да гласуват.', confirmLabel: 'Обяви' }) !== undefined) await run('publishMeeting', [id], 'Събранието е обявено')
  }
  const cancel = async () => {
    if (await confirm({ title: 'Отмяна на събранието?', confirmLabel: 'Отмени събранието', destructive: true }) !== undefined) await run('cancelMeeting', [id], 'Събранието е отменено')
  }
  const complete = async () => {
    const notes = await confirm({
      title: 'Приключване на събранието?',
      description: reached ? 'Гласовете се заключват и решенията се записват.' : `Няма кворум (${formatPercent(represented)} от нужните ${formatPercent(required)}). Нито едно решение няма да бъде прието.`,
      reasonLabel: 'Бележки към протокола (по избор)', reasonOptional: true, confirmLabel: 'Приключи',
    })
    if (notes !== undefined) await run('completeMeeting', [id, notes], 'Събранието е приключено')
  }

  const printProtocol = () => printDocument(`Протокол: ${meeting.title}`, `
    <p>${escapeHtml(building ? `${building.name}, ${building.address}, ${building.city}` : '')}<br>${MEETING_TYPE[meeting.meetingType]} събрание, ${formatDateTime(meeting.scheduledAt)}, ${escapeHtml(meeting.location)}</p>
    <p>Представени: ${formatPercent(represented)} от идеалните части. Необходими: ${formatPercent(required)}. ${reached ? 'Има кворум.' : 'Няма кворум.'}</p>
    <h2>Присъствали</h2>${htmlTable(['Апартамент', 'Собственик', 'Представител', 'Идеални части'], present.map((a) => {
      const entry = meeting.attendance.find((x) => x.apartmentId === a.id)!
      return [a.number, apartmentOwnerNames(data, a.id), entry.proxyName ?? (entry.online ? 'Гласувал онлайн' : ''), formatPercent(entry.idealParts, 4)]
    }))}
    <h2>Дневен ред и решения</h2>${meeting.agendaItems.map((item, i) => {
      const decision = meeting.decisions.find((d) => d.agendaItemId === item.id)
      const r = voteResult(meeting, item, data.votes.filter((v) => v.meetingId === id))
      return `<p><strong>${i + 1}. ${escapeHtml(item.title)}</strong>${item.description ? `<br>${escapeHtml(item.description)}` : ''}${item.type === 'vote'
        ? `<br>За: ${formatPercent(r.for)}, против: ${formatPercent(r.against)}, въздържали се: ${formatPercent(r.abstain)}.${decision ? ` <strong>${decision.passed ? 'Приема се.' : 'Не се приема.'}</strong>` : ''}` : ''}</p>`
    }).join('')}
    ${meeting.notes ? `<h2>Бележки</h2><p>${escapeHtml(meeting.notes)}</p>` : ''}
    <div class="signatures"><div>Председател</div><div>Протоколчик</div></div>`)

  return (
    <div className="space-y-6">
      <PageHeader
        title={meeting.title}
        description={`${MEETING_TYPE[meeting.meetingType]} събрание, ${building?.name ?? ''}`}
        back="/meetings"
        badge={<StatusBadge status={MEETING_STATUS[meeting.status]} />}
        actions={<>
          {role === 'owner' && open && <Button asChild><Link to="/voting"><Check /> Гласувай</Link></Button>}
          {!isPrivate && meeting.status === 'completed' && <Button variant="outline" onClick={printProtocol}><Printer /> Протокол</Button>}
          {editable && meeting.status === 'draft' && <Button onClick={publish}><Megaphone /> Обяви</Button>}
          {editable && meeting.status === 'published' && <Button onClick={() => run('startMeeting', [id], 'Събранието е открито')}><Play /> Открий</Button>}
          {editable && meeting.status === 'in_progress' && <Button onClick={complete}><CheckCircle2 /> Приключи</Button>}
          {editable && (meeting.status === 'draft' || meeting.status === 'published') && !hasVotes && <Button variant="outline" asChild><Link to={`/meetings/${id}/edit`}><Pencil /> Редакция</Link></Button>}
          {editable && meeting.status !== 'completed' && meeting.status !== 'cancelled' && <Button variant="outline" onClick={cancel}><Ban /> Отмени</Button>}
        </>}
      />
      <Card><CardContent className="space-y-6 pt-4 sm:pt-6">
        <DetailList items={[['Дата и час', formatDateTime(meeting.scheduledAt)], ['Място', meeting.location], ['Необходим кворум', meeting.quorumRule.type === 'custom' ? `Поне ${formatPercent(required)}` : QUORUM[meeting.quorumRule.type]]]} />
        {meeting.description && <p className="whitespace-pre-line text-sm">{meeting.description}</p>}
        {meeting.status !== 'draft' && meeting.status !== 'cancelled' && (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>Представени {formatPercent(represented)}, нужни {formatPercent(required)}</span>
              <Badge variant={reached ? 'success' : 'warning'}>{reached ? 'Има кворум' : 'Няма кворум'}</Badge>
            </div>
            <Progress value={Math.min(100, represented)} aria-label={`Представени ${formatPercent(represented)}`} />
          </div>
        )}
        {meeting.notes && <div className="text-sm"><h2 className="font-medium">Бележки</h2><p className="mt-1 whitespace-pre-line text-muted-foreground">{meeting.notes}</p></div>}
      </CardContent></Card>

      <Tabs defaultValue="agenda">
        <TabsList>
          <TabsTrigger value="agenda">Дневен ред</TabsTrigger>
          {!isPrivate && meeting.status !== 'draft' && <TabsTrigger value="attendance">Присъствие ({present.length})</TabsTrigger>}
          {meeting.decisions.length > 0 && <TabsTrigger value="decisions">Решения</TabsTrigger>}
        </TabsList>
        <TabsContent value="agenda" className="space-y-3">
          {meeting.agendaItems.map((item, index) => (
            <Card key={item.id}><CardContent className="space-y-4 pt-4 sm:pt-6">
              <div>
                <h2 className="font-medium">{index + 1}. {item.title}</h2>
                {item.description && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{item.description}</p>}
                {item.type === 'info' && <p className="mt-1 text-sm text-muted-foreground">Само за информация, не се гласува.</p>}
                {item.type === 'vote' && (isPrivate || meeting.status === 'draft') && <p className="mt-1 text-sm text-muted-foreground">Приема се с: {MAJORITY[item.majority].toLowerCase()}.</p>}
              </div>
              {item.type === 'vote' && !isPrivate && meeting.status !== 'draft' && <VoteTally meeting={meeting} item={item} />}
              {item.type === 'vote' && editable && open && (
                <>
                  <Button variant="outline" size="sm" aria-expanded={votingItem === item.id} onClick={() => setVotingItem(votingItem === item.id ? undefined : item.id)}>{votingItem === item.id ? 'Скрий гласовете' : 'Въведи гласове'}</Button>
                  {votingItem === item.id && (present.length === 0 ? <p className="text-sm text-muted-foreground">Първо отбележете кои апартаменти присъстват.</p> : (
                    <ul className="divide-y border-t text-sm">
                      {present.map((a) => (
                        <li key={a.id} className="flex flex-col justify-between gap-2 py-2 sm:flex-row sm:items-center">
                          <span>Ап. {a.number}, {apartmentOwnerNames(data, a.id)} <span className="text-muted-foreground">({formatPercent(a.idealParts)})</span></span>
                          <VoteButtons meetingId={id} itemId={item.id} apartmentId={a.id} apartmentNumber={a.number} />
                        </li>
                      ))}
                    </ul>
                  ))}
                </>
              )}
            </CardContent></Card>
          ))}
        </TabsContent>
        {!isPrivate && (
          <TabsContent value="attendance">
            <Card>
              <CardHeader><CardTitle>Присъстващи и упълномощени</CardTitle></CardHeader>
              <CardContent>
                {(editable && open ? apartments : present).length === 0 ? <EmptyState title="Няма отбелязани присъстващи." /> : (
                  <ul className="divide-y text-sm">
                    {(editable && open ? apartments : present).map((a) => (
                      <AttendanceRow key={a.id} meeting={meeting} apartment={a} owner={apartmentOwnerNames(data, a.id)} editable={editable && open} />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
        <TabsContent value="decisions">
          <Card><CardContent className="pt-4 sm:pt-6"><ul className="divide-y text-sm">
            {meeting.decisions.map((d) => (
              <li key={d.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                <span className="flex items-center gap-2 font-medium">
                  {d.passed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" /> : <XCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />}
                  {d.title}
                </span>
                {d.passed ? (
                  <span className="flex items-center gap-2">
                    <Badge variant={d.status === 'completed' ? 'success' : 'warning'}>{d.status === 'completed' ? 'Изпълнено' : 'Прието, чака изпълнение'}</Badge>
                    {editable && <Button size="sm" variant="outline" onClick={() => run('toggleDecision', [id, d.id], 'Решението е обновено')}>{d.status === 'completed' ? 'Върни за изпълнение' : 'Отбележи като изпълнено'}</Button>}
                  </span>
                ) : <Badge variant="secondary">Не е прието</Badge>}
              </li>
            ))}
          </ul></CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function AttendanceRow({ meeting, apartment, owner, editable }: { meeting: Meeting; apartment: { id: string; number: string; idealParts?: number }; owner: string; editable: boolean }) {
  const entry = meeting.attendance.find((a) => a.apartmentId === apartment.id)
  const [proxy, setProxy] = useState(entry?.proxyName ?? '')
  const save = (present: boolean) => run('setAttendance', [meeting.id, apartment.id, present, proxy])
  return (
    <li className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center">
      <label className="flex items-center gap-3">
        {editable && <Checkbox checked={!!entry} onCheckedChange={(checked) => save(checked === true)} />}
        <span><span className="font-medium">Ап. {apartment.number}</span>, {owner} <span className="text-muted-foreground">({formatPercent(apartment.idealParts)})</span></span>
      </label>
      {entry && (editable ? (
        <div className="w-full sm:w-64">
          <Input value={proxy} onChange={(e) => setProxy(e.target.value)} onBlur={() => proxy.trim() !== (entry.proxyName ?? '') && save(true)} placeholder="Пълномощник (по избор)" aria-label={`Пълномощник за ап. ${apartment.number}`} />
        </div>
      ) : <span className="text-muted-foreground">{entry.proxyName ? `Чрез ${entry.proxyName}` : entry.online ? 'Гласувал онлайн' : 'Лично'}</span>)}
    </li>
  )
}
