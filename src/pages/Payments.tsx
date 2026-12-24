import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { PaymentsTable } from '../components/common/finance-tables'
import { PageHeader, SearchInput, Toolbar } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { PAYMENT_METHOD, PAYMENT_STATUS, optionsOf } from '../lib/labels'
import { formatCurrency, formatDate, matches, sum, today } from '../lib/utils'

export function Payments() {
  const { payments, apartments } = useData()
  const { canEdit } = useUser()
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [method, setMethod] = useState('')
  const [status, setStatus] = useState('')
  const number = (id: string) => apartments.find((a) => a.id === id)?.number ?? ''
  const rows = payments.filter((p) =>
    matches(query, p.number, p.payerName, p.reference, number(p.apartmentId)) && (!building || p.buildingId === building) && (!method || p.paymentMethod === method) && (!status || p.status === status))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Плащания"
        description={`Получени по избраните филтри: ${formatCurrency(sum(rows.filter((p) => p.status === 'completed'), (p) => p.amount))}`}
        actions={<>
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`plashtania-${today()}`, ['Номер', 'Дата', 'Апартамент', 'Платец', 'Начин', 'Сума €', 'Статус', 'Основание'],
            rows.map((p) => [p.number, formatDate(p.paymentDate), number(p.apartmentId), p.payerName, PAYMENT_METHOD[p.paymentMethod], p.amount / 100, PAYMENT_STATUS[p.status].label, p.reference ?? '']))}><Download /> Експорт</Button>
          {canEdit('payments') && <Button asChild><Link to="/payments/new"><Plus /> Ново плащане</Link></Button>}
        </>}
      />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Номер, платец или апартамент" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Начин на плащане" all="Всички начини" options={optionsOf(PAYMENT_METHOD)} value={method} onChange={setMethod} />
        <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(PAYMENT_STATUS)} value={status} onChange={setStatus} />
      </Toolbar>
      <Card><PaymentsTable payments={rows} empty="Няма плащания, които отговарят на филтрите." /></Card>
    </div>
  )
}
