import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, CreditCard, Pencil, PiggyBank, Trash2, Wallet } from 'lucide-react'
import { Balance } from '../components/common/apartment-table'
import { ChargesTable, PaymentsTable } from '../components/common/finance-tables'
import { useConfirm } from '../components/common/confirm'
import { DetailList, EmptyState, NotFoundCard, PageHeader, StatCard, StatusBadge } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useUser } from '../contexts/AuthContext'
import { ACQUISITION, APARTMENT_STATUS, APARTMENT_TYPE, RESIDENCY } from '../lib/labels'
import { deleteApartment } from '../lib/operations'
import { run } from '../lib/run'
import { apartmentBalance, ownerName } from '../lib/selectors'
import { formatCurrency, formatDate, formatPercent } from '../lib/utils'

export function ApartmentDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const data = useData()
  const { canEdit, canView } = useUser()
  const apartment = data.apartments.find((a) => a.id === id)
  if (!apartment) return <NotFoundCard back="/apartments" title="Апартаментът не е намерен" />

  const building = data.buildings.find((b) => b.id === apartment.buildingId)
  const ownerships = data.ownerships.filter((o) => o.apartmentId === id).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const residents = data.residents.filter((r) => r.apartmentId === id)
  const { ledger } = data

  const remove = async () => {
    const answer = await confirm({ title: `Изтриване на ап. ${apartment.number}?`, description: 'Апартамент с начисления или плащания не може да бъде изтрит.', confirmLabel: 'Изтрий', destructive: true })
    if (answer !== undefined && run((tx) => deleteApartment(tx, id), 'Апартаментът е изтрит').ok) navigate('/apartments')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Апартамент ${apartment.number}`}
        description={building?.name}
        back="/apartments"
        badge={<StatusBadge status={APARTMENT_STATUS[apartment.status]} />}
        actions={<>
          {canEdit('payments') && <Button asChild><Link to={`/payments/new?apartment=${id}`}><CreditCard /> Ново плащане</Link></Button>}
          {canEdit('apartments') && <Button variant="outline" asChild><Link to={`/apartments/${id}/edit`}><Pencil /> Редакция</Link></Button>}
          {canEdit('apartments') && <Button variant="outline" onClick={remove}><Trash2 /> Изтрий</Button>}
        </>}
      />
      <div className="grid gap-3 sm:grid-cols-3 lg:gap-4">
        <StatCard label="Салдо" value={<Balance cents={apartmentBalance(ledger, id)} />} icon={Wallet} />
        <StatCard label="Просрочени" value={formatCurrency(ledger.overdueByApartment.get(id) ?? 0)} icon={AlertTriangle} />
        <StatCard label="Авансово платени" value={formatCurrency(ledger.creditByApartment.get(id) ?? 0)} icon={PiggyBank} />
      </div>
      <Tabs defaultValue="finance">
        <TabsList><TabsTrigger value="finance">Финанси</TabsTrigger><TabsTrigger value="people">Собственици и живущи</TabsTrigger><TabsTrigger value="info">Данни</TabsTrigger></TabsList>
        <TabsContent value="finance" className="space-y-6">
          <Card><CardHeader><CardTitle>Начисления</CardTitle></CardHeader><ChargesTable apartmentIds={[id]} /></Card>
          <Card><CardHeader><CardTitle>Плащания</CardTitle></CardHeader><PaymentsTable payments={data.payments.filter((p) => p.apartmentId === id)} hideApartment /></Card>
        </TabsContent>
        <TabsContent value="people" className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Собственици</CardTitle></CardHeader>
            {ownerships.length === 0 ? <EmptyState title="Няма вписан собственик." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Име</TableHead><TableHead className="text-right">Дял</TableHead><TableHead>Придобит чрез</TableHead><TableHead>От</TableHead><TableHead>До</TableHead></TableRow></TableHeader>
                <TableBody>
                  {ownerships.map((o) => (
                    <TableRow key={o.id} className={o.endDate ? 'text-muted-foreground' : undefined}>
                      <TableCell><Link to={`/owners/${o.ownerId}`} className="font-medium text-primary hover:underline">{ownerName(data.owners.find((x) => x.id === o.ownerId))}</Link></TableCell>
                      <TableCell className="text-right">{formatPercent(o.share)}</TableCell><TableCell>{ACQUISITION[o.acquisitionType]}</TableCell>
                      <TableCell>{formatDate(o.startDate)}</TableCell><TableCell>{o.endDate ? formatDate(o.endDate) : 'Настоящ'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Живущи</CardTitle>
              {canEdit('residents') && <Button size="sm" variant="outline" asChild><Link to={`/residents/new?apartment=${id}`}>Добави</Link></Button>}
            </CardHeader>
            {residents.length === 0 ? <EmptyState title="Няма вписани живущи." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Вид</TableHead><TableHead>Телефон</TableHead><TableHead>Настанен</TableHead><TableHead>Напуснал</TableHead></TableRow></TableHeader>
                <TableBody>
                  {residents.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{canView('residents') ? <Link to={`/residents/${r.id}/edit`} className="text-primary hover:underline">{r.firstName} {r.lastName}</Link> : `${r.firstName} ${r.lastName}`}</TableCell>
                      <TableCell>{RESIDENCY[r.residencyStatus]}</TableCell><TableCell>{r.phone}</TableCell><TableCell>{formatDate(r.moveInDate)}</TableCell><TableCell>{formatDate(r.moveOutDate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="info">
          <Card><CardContent className="pt-4 sm:pt-6"><DetailList items={[
            ['Сграда', building?.name], ['Вход', data.entrances.find((e) => e.id === apartment.entranceId)?.name], ['Етаж', String(apartment.floor)],
            ['Площ', `${apartment.area} м²`], ['Идеални части', formatPercent(apartment.idealParts, 4)], ['Стаи', String(apartment.roomCount)], ['Вид', APARTMENT_TYPE[apartment.type]],
          ]} /></CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
