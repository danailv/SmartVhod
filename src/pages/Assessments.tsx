import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Plus } from 'lucide-react'
import { BuildingFilter, FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, StatusBadge, Toolbar, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { CHARGE_STATE, optionsOf } from '../lib/labels'
import { assessmentTotals } from '../lib/selectors'
import { formatCurrency, formatDate, formatPeriod } from '../lib/utils'

export function Assessments() {
  const data = useData()
  const { canEdit } = useUser()
  const [building, setBuilding] = useState('')
  const [fee, setFee] = useState('')
  const [period, setPeriod] = useState('')
  const [state, setState] = useState('')
  const periods = [...new Set(data.assessments.map((a) => a.period))].sort().reverse()
  const rows = data.assessments
    .filter((a) => (!building || a.buildingId === building) && (!fee || a.feeTypeId === fee) && (!period || a.period === period))
    .map((assessment) => ({ assessment, totals: assessmentTotals(data, data.ledger, assessment) }))
    .filter((r) => !state || r.totals.state === state)
    .sort((a, b) => b.assessment.period.localeCompare(a.assessment.period) || a.assessment.feeTypeId.localeCompare(b.assessment.feeTypeId))
  const page = usePagination(rows)

  return (
    <div className="space-y-6">
      <PageHeader title="Начисления" actions={canEdit('assessments') && (
        <>
          <Button variant="outline" asChild><Link to="/assessments/new"><Plus /> Ново начисление</Link></Button>
          <Button asChild><Link to="/assessments/month"><CalendarCheck /> Такси за месеца</Link></Button>
        </>
      )} />
      <Toolbar>
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Такса" all="Всички такси" options={data.feeTypes.map((f) => ({ value: f.id, label: f.name }))} value={fee} onChange={setFee} />
        <FilterSelect label="Период" all="Всички периоди" options={periods.map((p) => ({ value: p, label: formatPeriod(p) }))} value={period} onChange={setPeriod} />
        <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(CHARGE_STATE)} value={state} onChange={setState} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма начисления, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Такса</TableHead><TableHead>Период</TableHead><TableHead>Сграда</TableHead><TableHead>Падеж</TableHead><TableHead className="text-right">Начислено</TableHead><TableHead className="text-right">Платено</TableHead><TableHead className="text-right">Остава</TableHead><TableHead>Статус</TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map(({ assessment, totals }) => (
                <TableRow key={assessment.id}>
                  <TableCell><Link to={`/assessments/${assessment.id}`} className="font-medium text-primary hover:underline">{data.feeTypes.find((f) => f.id === assessment.feeTypeId)?.name}</Link></TableCell>
                  <TableCell className="whitespace-nowrap">{formatPeriod(assessment.period)}</TableCell>
                  <TableCell>{data.buildings.find((b) => b.id === assessment.buildingId)?.name}</TableCell>
                  <TableCell>{formatDate(assessment.dueDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(totals.amount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(totals.paid)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(totals.due)}</TableCell>
                  <TableCell><StatusBadge status={CHARGE_STATE[totals.state]} /></TableCell>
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
