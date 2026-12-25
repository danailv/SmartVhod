import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { ApartmentTable } from '../components/common/apartment-table'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { IdealPartsButton, MissingIdealParts } from '../components/common/ideal-parts'
import { PageHeader, SearchInput, Toolbar, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { APARTMENT_STATUS, optionsOf } from '../lib/labels'
import { apartmentBalance, apartmentOwnerNames, peopleCount } from '../lib/selectors'
import { byNumber, matches, today } from '../lib/utils'

export function Apartments() {
  const data = useData()
  const { canEdit } = useUser()
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [status, setStatus] = useState('')
  const [balance, setBalance] = useState(params.get('balance') ?? '')
  const buildingName = (id: string) => data.buildings.find((b) => b.id === id)?.name ?? ''

  const rows = data.apartments
    .filter((a) => (!building || a.buildingId === building) && (!status || a.status === status) && matches(query, a.number, apartmentOwnerNames(data, a.id)))
    .filter((a) => {
      if (balance === 'overdue') return (data.ledger.overdueByApartment.get(a.id) ?? 0) > 0
      if (balance === 'debt') return apartmentBalance(data.ledger, a.id) > 0
      if (balance === 'credit') return apartmentBalance(data.ledger, a.id) < 0
      return true
    })
    .sort((a, b) => a.buildingId.localeCompare(b.buildingId) || byNumber(a, b))
  const page = usePagination(rows)

  const exportRows = () => downloadCsv(`apartamenti-${today()}`, ['Номер', 'Сграда', 'Етаж', 'Площ', 'Идеални части %', 'Собственик', 'Брой живущи', 'Брой кучета', 'Салдо €'],
    rows.map((a) => [a.number, buildingName(a.buildingId), String(a.floor), a.area, String(a.idealParts ?? '').replace('.', ','), apartmentOwnerNames(data, a.id), String(peopleCount(data, a)), String(a.dogs ?? 0), apartmentBalance(data.ledger, a.id) / 100]))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Апартаменти"
        actions={<>
          <Button variant="outline" onClick={exportRows} disabled={!rows.length}><Download /> Експорт</Button>
          <IdealPartsButton />
          {canEdit('apartments') && <Button asChild><Link to="/apartments/new"><Plus /> Нов апартамент</Link></Button>}
        </>}
      />
      <MissingIdealParts />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Номер или собственик" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(APARTMENT_STATUS)} value={status} onChange={setStatus} />
        <FilterSelect label="Салдо" all="Всяко салдо" options={[{ value: 'overdue', label: 'С просрочие' }, { value: 'debt', label: 'Със задължение' }, { value: 'credit', label: 'С кредит' }]} value={balance} onChange={setBalance} />
      </Toolbar>
      <Card>
        <ApartmentTable rows={page.rows} showBuilding={data.buildings.length > 1} empty="Няма апартаменти, които отговарят на филтрите." />
        {page.pager}
      </Card>
    </div>
  )
}
