import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, Banknote, DoorOpen, Pencil, Percent, Plus, Trash2 } from 'lucide-react'
import { ApartmentTable } from '../components/common/apartment-table'
import { useConfirm } from '../components/common/confirm'
import { DetailList, EmptyState, NotFoundCard, PageHeader, StatCard, StatusBadge, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useUser } from '../contexts/AuthContext'
import { ACCOUNT_TYPE, MEETING_STATUS, MEETING_TYPE } from '../lib/labels'
import { deleteBuilding } from '../lib/operations'
import { run } from '../lib/run'
import { ownerApartments, ownerName } from '../lib/selectors'
import { byNumber, formatCurrency, formatDateTime, formatPercent, sum } from '../lib/utils'

export function BuildingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const data = useData()
  const { canEdit } = useUser()
  const { ledger } = data
  const building = data.buildings.find((b) => b.id === id)
  const apartments = data.apartments.filter((a) => a.buildingId === id).sort(byNumber)
  const page = usePagination(apartments)
  if (!building) return <NotFoundCard back="/buildings" title="Сградата не е намерена" />

  const apartmentIds = new Set(apartments.map((a) => a.id))
  const ownerIds = new Set(data.ownerships.filter((o) => apartmentIds.has(o.apartmentId) && !o.endDate).map((o) => o.ownerId))
  const owners = data.owners.filter((o) => ownerIds.has(o.id))
  const accounts = data.cashAccounts.filter((a) => a.buildingId === id)
  const meetings = data.meetings.filter((m) => m.buildingId === id).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
  const idealParts = sum(apartments, (a) => a.idealParts)
  const partsAreOff = apartments.length > 0 && Math.abs(idealParts - 100) > 0.05

  const remove = async () => {
    const answer = await confirm({ title: `Изтриване на „${building.name}“?`, description: 'Сградата ще бъде премахната заедно с входовете, обявленията, сигналите и документите ѝ.', confirmLabel: 'Изтрий', destructive: true })
    if (answer !== undefined && run((tx) => deleteBuilding(tx, building.id), 'Сградата е изтрита').ok) navigate('/buildings')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={building.name}
        description={`${building.address}, ${building.postalCode} ${building.city}`}
        back="/buildings"
        actions={canEdit('buildings') && (
          <>
            <Button variant="outline" asChild><Link to={`/buildings/${id}/edit`}><Pencil /> Редакция</Link></Button>
            <Button variant="outline" onClick={remove}><Trash2 /> Изтрий</Button>
          </>
        )}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Апартаменти" value={apartments.length} icon={DoorOpen} />
        <StatCard label="Наличност" value={formatCurrency(sum(accounts, (a) => ledger.balanceByAccount.get(a.id) ?? 0))} icon={Banknote} />
        <StatCard label="Просрочени задължения" value={formatCurrency(sum(apartments, (a) => ledger.overdueByApartment.get(a.id) ?? 0))} icon={AlertTriangle} />
        <StatCard label="Сбор на идеалните части" value={formatPercent(idealParts)} icon={Percent} tone={partsAreOff ? 'bad' : undefined} hint={partsAreOff ? 'Сборът трябва да е 100%. Проверете апартаментите.' : undefined} />
      </div>

      <Tabs defaultValue="apartments">
        <TabsList>
          <TabsTrigger value="apartments">Апартаменти</TabsTrigger>
          <TabsTrigger value="owners">Собственици</TabsTrigger>
          <TabsTrigger value="accounts">Каси</TabsTrigger>
          <TabsTrigger value="meetings">Събрания</TabsTrigger>
          <TabsTrigger value="info">Данни</TabsTrigger>
        </TabsList>
        <TabsContent value="apartments" className="space-y-3">
          {canEdit('apartments') && <Button size="sm" asChild><Link to={`/apartments/new?building=${id}`}><Plus /> Нов апартамент</Link></Button>}
          <Card><ApartmentTable rows={page.rows} empty="В сградата още няма апартаменти." />{page.pager}</Card>
        </TabsContent>
        <TabsContent value="owners">
          <Card>
            {owners.length === 0 ? <EmptyState title="Няма собственици." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Телефон</TableHead><TableHead>Апартаменти</TableHead></TableRow></TableHeader>
                <TableBody>
                  {owners.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell><Link to={`/owners/${o.id}`} className="font-medium text-primary hover:underline">{ownerName(o)}</Link></TableCell>
                      <TableCell className="whitespace-nowrap">{o.phone}</TableCell>
                      <TableCell>{ownerApartments(data, o.id).filter((a) => a.buildingId === id).map((a) => a.number).join(', ')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="accounts">
          <Card>
            {accounts.length === 0 ? <EmptyState title="Няма каси и сметки." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Вид</TableHead><TableHead className="text-right">Наличност</TableHead></TableRow></TableHeader>
                <TableBody>
                  {accounts.map((a) => (
                    <TableRow key={a.id}><TableCell className="font-medium">{a.name}</TableCell><TableCell>{ACCOUNT_TYPE[a.type]}</TableCell><TableCell className="text-right tabular-nums">{formatCurrency(ledger.balanceByAccount.get(a.id) ?? 0)}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="meetings">
          <Card>
            {meetings.length === 0 ? <EmptyState title="Няма събрания." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Събрание</TableHead><TableHead>Вид</TableHead><TableHead>Дата</TableHead><TableHead>Статус</TableHead></TableRow></TableHeader>
                <TableBody>
                  {meetings.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell><Link to={`/meetings/${m.id}`} className="font-medium text-primary hover:underline">{m.title}</Link></TableCell>
                      <TableCell>{MEETING_TYPE[m.meetingType]}</TableCell><TableCell>{formatDateTime(m.scheduledAt)}</TableCell><TableCell><StatusBadge status={MEETING_STATUS[m.status]} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="info">
          <Card><CardContent className="pt-4 sm:pt-6">
            <DetailList items={[
              ['Адрес', `${building.address}, ${building.postalCode} ${building.city}`],
              ['Етажи', building.totalFloors],
              ['Входове', data.entrances.filter((e) => e.buildingId === id).map((e) => e.name).join(', ')],
              ...(canEdit('buildings') ? [['Домоуправител', data.users.find((u) => u.id === building.managerId)?.name] as [string, string | undefined]] : []),
            ]} />
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
