import type { Report } from '../../lib/reports'
import { cn, formatCurrency } from '../../lib/utils'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '../ui/table'

/** Numbers in a report are cents */
export const reportCell = (value: string | number) => (typeof value === 'number' ? formatCurrency(value) : value)

export function ReportTable({ report }: { report: Report }) {
  return (
    <Table>
      <TableHeader><TableRow>{report.header.map((h, i) => <TableHead key={h} className={cn(typeof report.rows[0]?.[i] === 'number' && 'text-right')}>{h}</TableHead>)}</TableRow></TableHeader>
      <TableBody>
        {report.rows.map((row, index) => <TableRow key={index}>{row.map((v, i) => <TableCell key={i} className={cn(typeof v === 'number' && 'whitespace-nowrap text-right tabular-nums')}>{reportCell(v)}</TableCell>)}</TableRow>)}
      </TableBody>
      {report.total && <TableFooter><TableRow>{report.total.map((v, i) => <TableCell key={i} className={cn('font-semibold', typeof v === 'number' && 'whitespace-nowrap text-right tabular-nums')}>{reportCell(v)}</TableCell>)}</TableRow></TableFooter>}
    </Table>
  )
}
