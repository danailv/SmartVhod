import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Plus, Repeat, TrendingDown, Wallet } from 'lucide-react'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { MonthlyExpenses } from '../components/common/monthly-expenses'
import { EmptyState, PageHeader, SearchInput, StatCard, StatusBadge, Toolbar, usePagination } from '../components/common/page'
import { PayAllButton } from '../components/common/pay-expenses'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { EXPENSE_CATEGORY, EXPENSE_STATUS, optionsOf } from '../lib/labels'
import { cn, currentPeriod, formatCurrency, formatDate, formatPeriod, matches, sum, today } from '../lib/utils'

export function Expenses() {
  const { expenses, recurringExpenses, suppliers } = useData()
  const { canEdit } = useUser()
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [period, setPeriod] = useState('')
  const supplier = (id?: string) => suppliers.find((s) => s.id === id)?.name ?? ''
  const rows = expenses
    .filter((e) => matches(query, e.number, e.description, e.invoiceNumber, supplier(e.supplierId)) && (!building || e.buildingId === building) && (!category || e.category === category) && (!status || e.status === status) && (!period || e.date.startsWith(period)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
  const page = usePagination(rows)
  const active = expenses.filter((e) => e.status !== 'cancelled')
  const month = active.filter((e) => e.date.startsWith(period || currentPeriod()))
  const pending = active.filter((e) => e.status === 'pending')
  const months = [...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort().reverse()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Разходи"
        actions={<>
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`razhodi-${today()}`, ['Номер', 'Дата', 'Описание', 'Вид', 'Доставчик', 'Фактура', 'Сума €', 'Статус'],
            rows.map((e) => [e.number, formatDate(e.date), e.description, EXPENSE_CATEGORY[e.category], supplier(e.supplierId), e.invoiceNumber ?? '', e.totalAmount / 100, EXPENSE_STATUS[e.status].label]))}><Download /> Експорт</Button>
          <PayAllButton />
          {canEdit('expenses') && <Button asChild><Link to="/expenses/new"><Plus /> Нов разход</Link></Button>}
        </>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={`За ${formatPeriod(period || currentPeriod())}`} value={formatCurrency(sum(month, (e) => e.totalAmount))} hint={`Платени: ${formatCurrency(sum(month.filter((e) => e.status === 'paid'), (e) => e.totalAmount))}`} icon={TrendingDown} />
        <StatCard label="Неплатени" value={formatCurrency(sum(pending, (e) => e.totalAmount))} hint={`Брой: ${pending.length}, от всички месеци`} icon={Wallet} tone={pending.some((e) => e.dueDate && e.dueDate < today()) ? 'bad' : undefined} />
        <StatCard label="Повтарят се всеки месец" value={formatCurrency(sum(recurringExpenses, (r) => r.amount + r.vatAmount))} hint={`Брой: ${recurringExpenses.length}`} icon={Repeat} />
      </div>
      <Tabs defaultValue="all">
        <TabsList><TabsTrigger value="all">Всички разходи</TabsTrigger><TabsTrigger value="monthly">Месечни</TabsTrigger></TabsList>
        <TabsContent value="all" className="space-y-4">
          <Toolbar>
            <SearchInput value={query} onChange={setQuery} placeholder="Описание, фактура или доставчик" />
            <BuildingFilter value={building} onChange={setBuilding} />
            <FilterSelect label="Вид" all="Всички видове" options={optionsOf(EXPENSE_CATEGORY)} value={category} onChange={setCategory} />
            <FilterSelect label="Месец" all="Всички месеци" options={months.map((m) => ({ value: m, label: formatPeriod(m) }))} value={period} onChange={setPeriod} />
            <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(EXPENSE_STATUS)} value={status} onChange={setStatus} />
          </Toolbar>
          <p className="text-sm text-muted-foreground">Общо без анулираните: {formatCurrency(sum(rows.filter((e) => e.status !== 'cancelled'), (e) => e.totalAmount))}</p>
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
        </TabsContent>
        <TabsContent value="monthly"><MonthlyExpenses /></TabsContent>
      </Tabs>
    </div>
  )
}
