import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, SearchInput, Toolbar, usePagination } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData } from '../contexts/AuthContext'
import { RESIDENCY, optionsOf } from '../lib/labels'
import { deleteResident } from '../lib/operations'
import { run } from '../lib/run'
import { formatDate, matches } from '../lib/utils'
import type { Resident } from '../types/entities'

export function Residents() {
  const { residents, apartments, buildings } = useData()
  const confirm = useConfirm()
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [status, setStatus] = useState('')
  const apartmentOf = (r: Resident) => apartments.find((a) => a.id === r.apartmentId)
  const rows = residents
    .filter((r) => matches(query, `${r.firstName} ${r.lastName}`, r.email, r.phone, apartmentOf(r)?.number) && (!building || apartmentOf(r)?.buildingId === building) && (!status || r.residencyStatus === status))
    .sort((a, b) => a.firstName.localeCompare(b.firstName, 'bg'))
  const page = usePagination(rows)

  const remove = async (resident: Resident) => {
    const answer = await confirm({
      title: `Изтриване на ${resident.firstName} ${resident.lastName}?`,
      description: 'Ако човекът се е изнесъл, по-добре въведете дата на напускане. Така историята се запазва.', confirmLabel: 'Изтрий', destructive: true,
    })
    if (answer !== undefined) run((tx) => deleteResident(tx, resident.id), 'Живущият е изтрит')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Живущи" actions={<Button asChild><Link to="/residents/new"><Plus /> Нов живущ</Link></Button>} />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Име, телефон или апартамент" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Вид" all="Всички видове" options={optionsOf(RESIDENCY)} value={status} onChange={setStatus} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма живущи, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Апартамент</TableHead><TableHead>Вид</TableHead><TableHead>Телефон</TableHead><TableHead>Настанен</TableHead><TableHead>Напуснал</TableHead><TableHead><span className="sr-only">Действия</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map((r) => {
                const apartment = apartmentOf(r)
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.firstName} {r.lastName}</TableCell>
                    <TableCell>{apartment ? <><Link to={`/apartments/${apartment.id}`} className="text-primary hover:underline">{apartment.number}</Link>{buildings.length > 1 && <span className="block text-xs text-muted-foreground">{buildings.find((b) => b.id === apartment.buildingId)?.name}</span>}</> : '—'}</TableCell>
                    <TableCell><Badge variant="outline">{RESIDENCY[r.residencyStatus]}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap">{r.phone}</TableCell><TableCell>{formatDate(r.moveInDate)}</TableCell><TableCell>{formatDate(r.moveOutDate)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" asChild><Link to={`/residents/${r.id}/edit`} aria-label={`Редакция на ${r.firstName} ${r.lastName}`}><Pencil /></Link></Button>
                      <Button variant="ghost" size="icon" onClick={() => remove(r)} aria-label={`Изтрий ${r.firstName} ${r.lastName}`}><Trash2 /></Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        {page.pager}
      </Card>
    </div>
  )
}
