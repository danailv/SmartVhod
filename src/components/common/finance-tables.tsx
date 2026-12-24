import { Link } from 'react-router-dom'
import { Printer } from 'lucide-react'
import type { Payment } from '../../types/entities'
import { useData, useUser } from '../../contexts/AuthContext'
import { CHARGE_STATE, PAYMENT_METHOD, PAYMENT_STATUS } from '../../lib/labels'
import { printReceipt } from '../../lib/receipt'
import { chargeState } from '../../lib/selectors'
import { formatCurrency, formatDate, formatPeriod } from '../../lib/utils'
import { Button } from '../ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { EmptyState, StatusBadge, usePagination } from './page'

/** Charges of the given apartments, newest first */
export function ChargesTable({ apartmentIds, onlyOpen }: { apartmentIds: string[]; onlyOpen?: boolean }) {
  const { assessmentItems, assessments, feeTypes, apartments, ledger } = useData()
  const byId = new Map(assessments.map((a) => [a.id, a]))
  const all = assessmentItems
    .filter((i) => apartmentIds.includes(i.apartmentId) && byId.has(i.assessmentId))
    .map((item) => {
      const assessment = byId.get(item.assessmentId)!
      const paid = ledger.paidByItem.get(item.id) ?? 0
      return { item, assessment, paid, state: chargeState(assessment, item.amount, paid) }
    })
    .filter((row) => !onlyOpen || (row.state !== 'paid' && row.state !== 'cancelled'))
    .sort((a, b) => b.assessment.period.localeCompare(a.assessment.period))
  const { rows, pager } = usePagination(all)
  if (all.length === 0) return <EmptyState title={onlyOpen ? 'Няма неплатени задължения.' : 'Няма начисления.'} />
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Период</TableHead>{apartmentIds.length > 1 && <TableHead>Апартамент</TableHead>}<TableHead>Такса</TableHead><TableHead>Падеж</TableHead>
            <TableHead className="text-right">Сума</TableHead><TableHead className="text-right">Платено</TableHead><TableHead>Статус</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ item, assessment, paid, state }) => (
            <TableRow key={item.id}>
              <TableCell className="whitespace-nowrap">{formatPeriod(assessment.period)}</TableCell>
              {apartmentIds.length > 1 && <TableCell>{apartments.find((a) => a.id === item.apartmentId)?.number}</TableCell>}
              <TableCell>{feeTypes.find((f) => f.id === assessment.feeTypeId)?.name}<span className="block text-xs text-muted-foreground">{assessment.formula}</span></TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(assessment.dueDate)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCurrency(item.amount)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCurrency(paid)}</TableCell>
              <TableCell><StatusBadge status={CHARGE_STATE[state]} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pager}
    </>
  )
}

export function PaymentsTable({ payments, hideApartment, empty = 'Няма плащания.' }: { payments: Payment[]; hideApartment?: boolean; empty?: string }) {
  const data = useData()
  const { apartments } = data
  const { canView } = useUser()
  const { rows, pager } = usePagination([...payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.number.localeCompare(a.number)))
  if (payments.length === 0) return <EmptyState title={empty} />
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Номер</TableHead><TableHead>Дата</TableHead>{!hideApartment && <TableHead>Апартамент</TableHead>}<TableHead>Платец</TableHead>
            <TableHead>Начин</TableHead><TableHead className="text-right">Сума</TableHead><TableHead>Статус</TableHead><TableHead><span className="sr-only">Разписка</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="whitespace-nowrap font-medium">{canView('payments') ? <Link to={`/payments/${p.id}`} className="text-primary hover:underline">{p.number}</Link> : p.number}</TableCell>
              <TableCell>{formatDate(p.paymentDate)}</TableCell>
              {!hideApartment && <TableCell>{apartments.find((a) => a.id === p.apartmentId)?.number}</TableCell>}
              <TableCell>{p.payerName}</TableCell><TableCell>{PAYMENT_METHOD[p.paymentMethod]}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatCurrency(p.amount)}</TableCell>
              <TableCell><StatusBadge status={PAYMENT_STATUS[p.status]} /></TableCell>
              <TableCell className="text-right"><Button variant="ghost" size="icon" onClick={() => printReceipt(data, p)} aria-label={`Разписка за ${p.number}`}><Printer /></Button></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pager}
    </>
  )
}
