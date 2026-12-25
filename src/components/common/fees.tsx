import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useData, useWaitingFees } from '../../contexts/AuthContext'
import { CHARGE_STATE, optionsOf } from '../../lib/labels'
import type { calculateAssessment } from '../../lib/operations'
import { run } from '../../lib/run'
import { assessmentTotals } from '../../lib/selectors'
import { byNumber, currentPeriod, endOfPeriod, formatCurrency, formatDate, formatPeriod, sum } from '../../lib/utils'
import { date } from '../../lib/validation'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'
import { Input } from '../ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { FilterSelect } from './filters'
import { EmptyState, StatusBadge, Toolbar, usePagination } from './page'

/** What each apartment will pay, before anything is sent */
export function AmountsPreview({ title, items }: { title: string; items: ReturnType<typeof calculateAssessment>['items'] }) {
  const { apartments } = useData()
  const free = apartments.filter((a) => !items.some((i) => i.apartment.id === a.id)).sort(byNumber)
  return (
    <section aria-live="polite" className="rounded-md border text-sm">
      <h2 className="border-b px-4 py-3 font-medium">{title}</h2>
      <ul className="max-h-72 overflow-y-auto px-4 py-2">
        {[...items].sort((a, b) => byNumber(a.apartment, b.apartment)).map(({ apartment, amount }) => (
          <li key={apartment.id} className="flex justify-between py-1"><span>Ап. {apartment.number}</span><span className="tabular-nums">{formatCurrency(amount)}</span></li>
        ))}
      </ul>
      {free.length > 0 && <p className="border-t px-4 py-3 text-warning">Няма да платят нищо: ап. {free.map((a) => a.number).join(', ')}. Проверете данните им, ако това не е вярно.</p>}
      <p className="flex justify-between border-t px-4 py-3 font-semibold"><span>Общо, апартаменти: {items.length}</span><span className="tabular-nums">{formatCurrency(sum(items, (i) => i.amount))}</span></p>
      <p className="border-t px-4 py-3 text-muted-foreground">Собствениците с одобрен профил ще получат известие и ще я видят в „Моите задължения“.</p>
    </section>
  )
}

/** Fees that were already sent, newest first. For one fee, or for all of them. */
export function SentFees({ feeTypeId }: { feeTypeId?: string }) {
  const data = useData()
  const [fee, setFee] = useState('')
  const [period, setPeriod] = useState('')
  const [state, setState] = useState('')
  const own = data.assessments.filter((a) => !feeTypeId || a.feeTypeId === feeTypeId)
  const periods = [...new Set(own.map((a) => a.period))].sort().reverse()
  const rows = own
    .filter((a) => (!fee || a.feeTypeId === fee) && (!period || a.period === period))
    .map((assessment) => ({ assessment, name: data.feeTypes.find((f) => f.id === assessment.feeTypeId)?.name ?? '—', totals: assessmentTotals(data, data.ledger, assessment) }))
    .filter((r) => !state || r.totals.state === state)
    .sort((a, b) => b.assessment.period.localeCompare(a.assessment.period) || a.name.localeCompare(b.name) || b.assessment.createdAt.localeCompare(a.assessment.createdAt))
  const page = usePagination(rows)

  return (
    <div className="space-y-4">
      {!feeTypeId && (
        <Toolbar>
          <FilterSelect label="Такса" all="Всички такси" options={data.feeTypes.map((f) => ({ value: f.id, label: f.name }))} value={fee} onChange={setFee} />
          <FilterSelect label="Месец" all="Всички месеци" options={periods.map((p) => ({ value: p, label: formatPeriod(p) }))} value={period} onChange={setPeriod} />
          <FilterSelect label="Статус" all="Всички статуси" options={optionsOf(CHARGE_STATE)} value={state} onChange={setState} />
        </Toolbar>
      )}
      <Card>
        {rows.length === 0 ? <EmptyState title={own.length ? 'Няма такси, които отговарят на филтрите.' : 'Още не е изпращана.'} /> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>Месец</TableHead>{!feeTypeId && <TableHead>Такса</TableHead>}<TableHead>Платима до</TableHead><TableHead className="text-right">Общо</TableHead>
              <TableHead className="text-right">Платено</TableHead><TableHead className="text-right">Остава</TableHead><TableHead>Статус</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {page.rows.map(({ assessment, name, totals }) => (
                <TableRow key={assessment.id}>
                  <TableCell className="whitespace-nowrap"><Link to={`/fees/sent/${assessment.id}`} className="font-medium text-primary hover:underline">{formatPeriod(assessment.period)}</Link></TableCell>
                  {!feeTypeId && <TableCell>{name}</TableCell>}
                  <TableCell className="whitespace-nowrap">{formatDate(assessment.dueDate)}</TableCell>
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

/** Sends this month's fees that are not sent on their own */
export function SendWaitingDialog({ onClose }: { onClose: () => void }) {
  const { buildings } = useData()
  const waiting = useWaitingFees()
  const period = currentPeriod()
  const [skipped, setSkipped] = useState<string[]>([])
  const [dueDate, setDueDate] = useState(endOfPeriod(period))
  const [isSaving, setIsSaving] = useState(false)
  const chosen = waiting.filter((fee) => !fee.problem && !skipped.includes(fee.feeType.id))
  const isDate = date.safeParse(dueDate).success

  const send = async () => {
    setIsSaving(true)
    const fees = chosen.map((fee) => ({ feeTypeId: fee.feeType.id, total: fee.total }))
    const result = await run('generateMonth', [{ buildingId: buildings[0]!.id, period, dueDate, fees }], 'Таксите са изпратени на всички')
    setIsSaving(false)
    if (result.ok) onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Такси за {formatPeriod(period)}</DialogTitle>
          <DialogDescription>Махнете отметката на тези, които не искате да изпращате сега.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[45dvh] divide-y overflow-y-auto rounded-md border text-sm">
          {waiting.map(({ feeType, problem, formula, total }) => (
            <li key={feeType.id}>
              <label className="flex items-start gap-3 px-3 py-2.5">
                <Checkbox className="mt-0.5" disabled={isSaving || !!problem} checked={!problem && !skipped.includes(feeType.id)} aria-label={feeType.name}
                  onCheckedChange={(checked) => setSkipped(checked === true ? skipped.filter((id) => id !== feeType.id) : [...skipped, feeType.id])} />
                <span className="min-w-0 flex-1">{feeType.name}<span className={problem ? 'block text-xs text-destructive' : 'block text-xs text-muted-foreground'}>{problem ?? formula}</span></span>
                <span className="shrink-0 font-medium tabular-nums">{formatCurrency(total)}</span>
              </label>
            </li>
          ))}
        </ul>
        <Input label="Платими до" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} error={isDate ? undefined : 'Изберете дата'} />
        <p className="flex justify-between font-semibold"><span>Общо</span><span className="tabular-nums">{formatCurrency(sum(chosen, (fee) => fee.total))}</span></p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Отказ</Button>
          <Button onClick={() => void send()} disabled={isSaving || !isDate || !chosen.length} aria-busy={isSaving}>{isSaving && <Loader2 className="animate-spin" />}Изпрати на всички</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
