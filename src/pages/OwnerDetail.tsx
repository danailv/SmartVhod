import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { ApartmentTable } from '../components/common/apartment-table'
import { useConfirm } from '../components/common/confirm'
import { ChargesTable } from '../components/common/finance-tables'
import { DetailList, NotFoundCard, PageHeader } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { deleteOwner } from '../lib/operations'
import { run } from '../lib/run'
import { ownerApartments, ownerName } from '../lib/selectors'
import { formatDate } from '../lib/utils'

export function OwnerDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const data = useData()
  const { canEdit } = useUser()
  const owner = data.owners.find((o) => o.id === id)
  if (!owner) return <NotFoundCard back="/owners" title="Собственикът не е намерен" />
  const apartments = ownerApartments(data, id)
  const former = data.ownerships.filter((o) => o.ownerId === id && o.endDate)

  const remove = async () => {
    const answer = await confirm({ title: `Изтриване на ${ownerName(owner)}?`, description: 'Собственик, който е свързан с имоти, не може да бъде изтрит.', confirmLabel: 'Изтрий', destructive: true })
    if (answer !== undefined && run((tx) => deleteOwner(tx, id), 'Собственикът е изтрит').ok) navigate('/owners')
  }

  return (
    <div className="space-y-6">
      <PageHeader title={ownerName(owner)} description={owner.isCompany ? 'Фирма' : 'Физическо лице'} back="/owners" actions={canEdit('owners') && (
        <>
          <Button variant="outline" asChild><Link to={`/owners/${id}/edit`}><Pencil /> Редакция</Link></Button>
          <Button variant="outline" onClick={remove}><Trash2 /> Изтрий</Button>
        </>
      )} />
      <Card><CardContent className="pt-4 sm:pt-6"><DetailList items={[
        ['Телефон', <a key="t" href={`tel:${owner.phone.replace(/\s/g, '')}`} className="hover:underline">{owner.phone}</a>],
        ['Имейл', owner.email && <a key="e" href={`mailto:${owner.email}`} className="hover:underline">{owner.email}</a>],
        ['Адрес', owner.address],
        ...(owner.isCompany ? [['Представител', `${owner.firstName} ${owner.lastName}`], ['ЕИК / ДДС номер', owner.vatNumber]] as [string, string | undefined][] : []),
      ]} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Апартаменти</CardTitle></CardHeader><ApartmentTable rows={apartments} showBuilding empty="Няма настоящи имоти." /></Card>
      {former.length > 0 && (
        <Card><CardHeader><CardTitle>Предишни имоти</CardTitle></CardHeader><CardContent><ul className="space-y-1 text-sm">
          {former.map((o) => <li key={o.id}>Ап. {data.apartments.find((a) => a.id === o.apartmentId)?.number}, {formatDate(o.startDate)} – {formatDate(o.endDate)}</li>)}
        </ul></CardContent></Card>
      )}
      <Card><CardHeader><CardTitle>Неплатени задължения</CardTitle></CardHeader><ChargesTable apartmentIds={apartments.map((a) => a.id)} onlyOpen /></Card>
    </div>
  )
}
