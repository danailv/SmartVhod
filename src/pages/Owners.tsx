import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { Balance } from '../components/common/apartment-table'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, SearchInput, Toolbar, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { apartmentBalance, ownerApartments, ownerName } from '../lib/selectors'
import { matches, sum, today } from '../lib/utils'

export function Owners() {
  const data = useData()
  const { canEdit } = useUser()
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [kind, setKind] = useState('')
  const rows = data.owners
    .map((owner) => {
      const apartments = ownerApartments(data, owner.id)
      return { owner, apartments, balance: sum(apartments, (a) => apartmentBalance(data.ledger, a.id)) }
    })
    .filter(({ owner, apartments }) =>
      matches(query, ownerName(owner), owner.email, owner.phone) && (!building || apartments.some((a) => a.buildingId === building)) && (!kind || owner.isCompany === (kind === 'company')))
    .sort((a, b) => ownerName(a.owner).localeCompare(ownerName(b.owner), 'bg'))
  const page = usePagination(rows)

  return (
    <div className="space-y-6">
      <PageHeader title="Собственици" actions={<>
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`sobstvenici-${today()}`, ['Име', 'Телефон', 'Имейл', 'Апартаменти', 'Салдо €'],
          rows.map((r) => [ownerName(r.owner), r.owner.phone, r.owner.email, r.apartments.map((a) => a.number).join(', '), r.balance / 100]))}><Download /> Експорт</Button>
        {canEdit('owners') && <Button asChild><Link to="/owners/new"><Plus /> Нов собственик</Link></Button>}
      </>} />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Име, телефон или имейл" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Вид" all="Лица и фирми" options={[{ value: 'person', label: 'Физически лица' }, { value: 'company', label: 'Фирми' }]} value={kind} onChange={setKind} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма собственици, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Телефон</TableHead><TableHead>Имейл</TableHead><TableHead>Апартаменти</TableHead><TableHead className="text-right">Салдо</TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map(({ owner, apartments, balance }) => (
                <TableRow key={owner.id}>
                  <TableCell><Link to={`/owners/${owner.id}`} className="font-medium text-primary hover:underline">{ownerName(owner)}</Link></TableCell>
                  <TableCell className="whitespace-nowrap"><a href={`tel:${owner.phone.replace(/\s/g, '')}`} className="hover:underline">{owner.phone}</a></TableCell>
                  <TableCell>{owner.email ? <a href={`mailto:${owner.email}`} className="hover:underline">{owner.email}</a> : '—'}</TableCell>
                  <TableCell>{apartments.map((a) => a.number).join(', ') || '—'}</TableCell>
                  <TableCell className="text-right"><Balance cents={balance} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {page.pager}
      </Card>
    </div>
  )
}
