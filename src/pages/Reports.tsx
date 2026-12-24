import { useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { BuildingFilter } from '../components/common/filters'
import { EmptyState, PageHeader, Toolbar } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Select } from '../components/ui/select'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData } from '../contexts/AuthContext'
import { downloadCsv, escapeHtml, htmlTable, printDocument } from '../lib/export'
import { REPORTS } from '../lib/reports'
import { cn, currentPeriod, endOfPeriod, formatCurrency, formatDate, lastPeriods } from '../lib/utils'

const NAMES: Record<keyof typeof REPORTS, string> = {
  monthly: 'Приходи и разходи', expenses: 'Разходи по видове', debts: 'Задължения', collection: 'Събираемост', accounts: 'Каси и сметки', payments: 'Плащания', funds: 'Целеви фондове',
}
/** These show the situation today, so a period does not apply */
const CURRENT: (keyof typeof REPORTS)[] = ['debts', 'funds']

const cell = (value: string | number) => (typeof value === 'number' ? formatCurrency(value) : value)

export function Reports() {
  const data = useData()
  const [kind, setKind] = useState<keyof typeof REPORTS>('monthly')
  const [building, setBuilding] = useState('')
  const [from, setFrom] = useState(`${lastPeriods(6)[0]}-01`)
  const [to, setTo] = useState(endOfPeriod(currentPeriod()))
  const usesPeriod = !CURRENT.includes(kind)
  const report = REPORTS[kind]({ data, buildingId: building, from: from || '0000-01-01', to: to || '9999-12-31' })
  const buildingName = data.buildings.find((b) => b.id === building)?.name ?? data.buildings.map((b) => b.name).join(', ')
  const all = report.total ? [...report.rows, report.total] : report.rows

  return (
    <div className="space-y-6">
      <PageHeader title="Отчети" actions={<>
        <Button variant="outline" disabled={!report.rows.length} onClick={() => downloadCsv(`otchet-${kind}`, report.header, all.map((r) => r.map((v) => (typeof v === 'number' ? v / 100 : v))))}><Download /> Excel (CSV)</Button>
        <Button variant="outline" disabled={!report.rows.length} onClick={() => printDocument(report.title, `<p>${escapeHtml(buildingName)}${usesPeriod ? `<br>Период: ${formatDate(from)} – ${formatDate(to)}` : ''}</p>${report.note ? `<p>${escapeHtml(report.note)}</p>` : ''}${htmlTable(report.header, all.map((r) => r.map(cell)))}`)}><Printer /> Печат / PDF</Button>
      </>} />
      <Toolbar>
        <Select aria-label="Отчет" className="sm:w-60" options={Object.entries(NAMES).map(([value, label]) => ({ value, label }))} value={kind} onValueChange={(v) => setKind(v as typeof kind)} />
        <BuildingFilter value={building} onChange={setBuilding} />
        {usesPeriod && (
          <div className="flex items-center gap-2">
            <Input type="date" aria-label="От дата" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <span aria-hidden="true">–</span>
            <Input type="date" aria-label="До дата" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </Toolbar>
      <Card>
        <CardHeader><CardTitle>{report.title}</CardTitle>{report.note && <p className="text-sm text-muted-foreground">{report.note}</p>}</CardHeader>
        {report.rows.length === 0 ? <CardContent><EmptyState title="Няма данни за избрания период." /></CardContent> : (
          <Table>
            <TableHeader><TableRow>{report.header.map((h, i) => <TableHead key={h} className={cn(typeof report.rows[0]?.[i] === 'number' && 'text-right')}>{h}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {report.rows.map((row, index) => <TableRow key={index}>{row.map((v, i) => <TableCell key={i} className={cn(typeof v === 'number' && 'whitespace-nowrap text-right tabular-nums')}>{cell(v)}</TableCell>)}</TableRow>)}
            </TableBody>
            {report.total && <TableFooter><TableRow>{report.total.map((v, i) => <TableCell key={i} className={cn('font-semibold', typeof v === 'number' && 'whitespace-nowrap text-right tabular-nums')}>{cell(v)}</TableCell>)}</TableRow></TableFooter>}
          </Table>
        )}
      </Card>
    </div>
  )
}
