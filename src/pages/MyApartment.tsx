import { Link } from 'react-router-dom'
import { Bell, Home, Receipt, MessageSquareWarning, Vote } from 'lucide-react'
import { Balance } from '../components/common/apartment-table'
import { DetailList, EmptyState, PageHeader } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useData, useNewFees, useUser } from '../contexts/AuthContext'
import { APARTMENT_TYPE, RESIDENCY } from '../lib/labels'
import { apartmentBalance, apartmentResidents, peopleCount } from '../lib/selectors'
import { byNumber, formatCurrency, formatDate, formatPercent, formatPeriod } from '../lib/utils'

export function MyApartment() {
  const data = useData()
  const { user, canView } = useUser()
  const showMoney = canView('myFees')
  const newFees = useNewFees()
  const announcements = [...data.announcements].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.publishAt.localeCompare(a.publishAt)).slice(0, 4)

  return (
    <div className="space-y-6">
      <PageHeader title={`Здравейте, ${user.name.split(' ')[0]}`} actions={<>
        {canView('voting') && <Button variant="outline" asChild><Link to="/voting"><Vote /> Гласувания</Link></Button>}
        <Button asChild><Link to="/complaints/new"><MessageSquareWarning /> Подай сигнал</Link></Button>
      </>} />
      {newFees.length > 0 && (
        <Card><CardContent className="flex flex-col gap-3 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:pt-6">
          <div className="flex items-start gap-3">
            <Receipt className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="font-medium">{newFees.length === 1 ? 'Имате нова такса' : `Имате нови такси: ${newFees.length}`}</p>
              <ul className="text-muted-foreground">{newFees.slice(0, 5).map(({ item, assessment }) => (
                <li key={item.id}>{data.feeTypes.find((f) => f.id === assessment.feeTypeId)?.name}{data.apartments.length > 1 && `, ап. ${data.apartments.find((a) => a.id === item.apartmentId)?.number}`}, {formatPeriod(assessment.period)}: {formatCurrency(item.amount)}</li>
              ))}</ul>
            </div>
          </div>
          <Button className="shrink-0" asChild><Link to="/my-fees">Виж задълженията</Link></Button>
        </CardContent></Card>
      )}
      {data.apartments.length === 0 && <Card><EmptyState icon={Home} title="Към профила ви още няма свързан имот. Обърнете се към домоуправителя." /></Card>}
      {[...data.apartments].sort(byNumber).map((a) => {
        const building = data.buildings.find((b) => b.id === a.buildingId)
        return (
          <Card key={a.id}>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div><CardTitle>Апартамент {a.number}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{building?.name}, {building?.address}, {building?.city}</p></div>
              {showMoney && <div className="text-right"><Balance cents={apartmentBalance(data.ledger, a.id)} /><Link to="/my-fees" className="block text-sm text-primary hover:underline">Задължения</Link></div>}
            </CardHeader>
            <CardContent>
              <DetailList items={[
                ['Етаж', String(a.floor)], ['Площ', `${a.area} м²`],
                ['Идеални части', formatPercent(a.idealParts, 4)], ['Вид', APARTMENT_TYPE[a.type]],
                ['Брой живущи', String(peopleCount(data, a))], ['Брой кучета', String(a.dogs ?? 0)],
                ['Живущи', apartmentResidents(data, a.id).map((r) => `${r.firstName} ${r.lastName} (${RESIDENCY[r.residencyStatus].toLowerCase()})`).join(', ')],
              ]} />
            </CardContent>
          </Card>
        )
      })}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Обявления</CardTitle><Link to="/announcements" className="text-sm text-primary hover:underline">Всички</Link></CardHeader>
        <CardContent>
          {announcements.length === 0 ? <EmptyState icon={Bell} title="Няма обявления." /> : (
            <ul className="-my-2 divide-y text-sm">{announcements.map((a) => (
              <li key={a.id}><Link to={`/announcements#${a.id}`} className="flex justify-between gap-3 py-2.5 hover:text-primary"><span className="font-medium">{a.title}</span><span className="shrink-0 text-muted-foreground">{formatDate(a.publishAt)}</span></Link></li>
            ))}</ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
