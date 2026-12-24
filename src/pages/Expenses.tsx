import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, SearchInput, StatusBadge, Toolbar, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { EXPENSE_CATEGORY, EXPENSE_STATUS, optionsOf } from '../lib/labels'
import { cn, formatCurrency, formatDate, matches, sum, today } from '../lib/utils'

export function Expenses() {
  const { expenses, suppliers } = useData()
  const { canEdit } = useUser()
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const supplier = (id?: string) => suppliers.find((s) => s.id === id)?.name ?? ''
  const rows = expenses
    .filter((e) => matches(query, e.number, e.description, e.invoiceNumber, supplier(e.supplierId)) && (!building || e.buildingId === building) && (!category || e.category === category) && (!status || e.status === status))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
  const page = usePagination(rows)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Разходи"
        description={`Общо без анулираните: ${formatCurrency(sum(rows.filter((e) => e.status !== 'cancelled'), (e) => e.totalAmount))}`}
        actions={<>
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`razhodi-${today()}`, ['Номер', 'Дата', 'Описание', 'Вид', 'Доставчик', 'Фактура', 'Сума €', 'Статус'],
            rows.map((e) => [e.number, formatDate(e.date), e.description, EXPENSE_CATEGORY[e.category], supplier(e.supplierId), e.invoiceNumber ?? '', e.totalAmount / 100, EXPENSE_STATUS[e.status].label]))}><Download /> Експорт</Button>
          {canEdit('expenses') && <Button asChild><Link to="/expenses/new"><Plus /> Нов разход</Link></Button>}
        </>}
      />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Описание, фактура или доставчик" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Вид" all="Всички видове" options={optionsOf(EXPENSE_CATEGORY)} value={category} onChange={setCategory} />
        <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(EXPENSE_STATUS)} value={status} onChange={setStatus} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма разходи, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Номер</TableHead><TableHead>Описание</TableHead><TableHead>Вид</TableHead><TableHead>Дата</TableHead><TableHead>Срок</TableHead><TableHead className="text-right">Сума</TableHead><TableHead>Статус</TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map((e) => (
                <TableRow key={e.id}>
                  <TableCell><Link to={`/expenses/${e.id}`} className="whitespace-nowrap font-medium text-primary hover:underline">{e.number}</Link></TableCell>
                  <TableCell>{e.description}<span className="block text-xs text-muted-foreground">{supplier(e.supplierId)}</span></TableCell>
                  <TableCell>{EXPENSE_CATEGORY[e.category]}</TableCell><TableCell>{formatDate(e.date)}</TableCell>
                  <TableCell className={cn(e.status === 'pending' && e.dueDate && e.dueDate < today() && 'font-medium text-destructive')}>{formatDate(e.dueDate)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatCurrency(e.totalAmount)}</TableCell>
                  <TableCell><StatusBadge status={EXPENSE_STATUS[e.status]} /></TableCell>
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
