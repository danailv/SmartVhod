import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarCheck, Loader2 } from 'lucide-react'
import { EmptyState, PageHeader } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Checkbox } from '../components/ui/checkbox'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData } from '../contexts/AuthContext'
import { monthlyFees } from '../lib/operations'
import { run } from '../lib/run'
import { byNumber, currentPeriod, endOfPeriod, formatCurrency, formatPeriod, sum } from '../lib/utils'
import { date, period as periodField } from '../lib/validation'

/** Prepares all monthly fees at once. For the ones that are not charged automatically, so someone checks the amounts first. */
export function MonthForm() {
  const data = useData()
  const navigate = useNavigate()
  const [period, setPeriod] = useState(currentPeriod())
  const [dueDate, setDueDate] = useState(endOfPeriod(currentPeriod()))
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [isSaving, setIsSaving] = useState(false)
  const building = data.buildings[0]
  const isPeriod = periodField.safeParse(period).success
  const isDate = date.safeParse(dueDate).success

  const fees = building && isPeriod ? monthlyFees(data, building.id, period) : []
  const chosen = fees.filter((fee) => !fee.problem && (choices[fee.feeType.id] ?? !fee.wasCancelled))
  const total = sum(chosen, (fee) => fee.total)
  const rows = data.apartments
    .map((apartment) => ({ apartment, amounts: chosen.map((fee) => fee.items.find((i) => i.apartment.id === apartment.id)?.amount ?? 0) }))
    .sort((a, b) => byNumber(a.apartment, b.apartment))

  const changePeriod = (value: string) => {
    setPeriod(value)
    setChoices({})
    if (periodField.safeParse(value).success) setDueDate(endOfPeriod(value))
  }
  const save = async () => {
    setIsSaving(true)
    const input = { buildingId: building!.id, period, dueDate, fees: chosen.map((fee) => ({ feeTypeId: fee.feeType.id, total: fee.total })) }
    const result = await run('generateMonth', [input], `Таксите за ${formatPeriod(period)} са начислени`)
    setIsSaving(false)
    if (result.ok) navigate('/assessments')
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Такси за месеца" description="Сумите са изчислени по правилата на сградата. Нищо не се начислява, преди да го потвърдите." back="/assessments" />
      <Card><CardContent className="grid items-start gap-4 pt-4 sm:grid-cols-2 sm:pt-6">
        <Input label="За месец" type="month" value={period} onChange={(e) => changePeriod(e.target.value)} error={isPeriod ? undefined : 'Изберете месец'} />
        <Input label="Платими до" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} error={isDate ? undefined : 'Изберете дата'} />
      </CardContent></Card>

      {isPeriod && fees.length === 0 && (
        <Card><EmptyState icon={CalendarCheck} title={`Няма такси за начисляване за ${formatPeriod(period)}`}>
          <p className="text-sm text-muted-foreground">Всички вече са начислени или няма активни правила. Вижте <Link to="/fees" className="text-primary hover:underline">Такси и правила</Link>.</p>
        </EmptyState></Card>
      )}

      {fees.length > 0 && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Такси</CardTitle>
              <p className="text-sm text-muted-foreground">Ако дадена такса не се събира всеки месец, направете правилото ѝ неактивно в <Link to="/fees" className="text-primary hover:underline">Такси и правила</Link>.</p>
            </CardHeader>
            <CardContent><ul className="divide-y text-sm">
              {fees.map((fee) => (
                <li key={fee.feeType.id}>
                  <label className="flex items-start gap-3 py-3">
                    <Checkbox className="mt-0.5" disabled={!!fee.problem || isSaving} checked={chosen.includes(fee)} onCheckedChange={(checked) => setChoices({ ...choices, [fee.feeType.id]: checked === true })} aria-label={fee.feeType.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{fee.feeType.name}</span>
                      <span className={fee.problem ? 'text-destructive' : 'text-muted-foreground'}>{fee.problem ?? fee.formula}</span>
                      {fee.wasCancelled && <span className="block text-muted-foreground">За този месец вече е начислена и анулирана.</span>}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">{formatCurrency(fee.total)}</span>
                  </label>
                </li>
              ))}
            </ul></CardContent>
          </Card>

          {chosen.length > 0 && (
            <Card>
              <CardHeader><CardTitle>По апартаменти</CardTitle></CardHeader>
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Апартамент</TableHead>
                  {chosen.map((fee) => <TableHead key={fee.feeType.id} className="text-right">{fee.feeType.name}</TableHead>)}
                  <TableHead className="text-right">Общо</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {rows.map(({ apartment, amounts }) => (
                    <TableRow key={apartment.id}>
                      <TableCell className="font-medium">{apartment.number}</TableCell>
                      {amounts.map((amount, i) => <TableCell key={chosen[i]!.feeType.id} className="whitespace-nowrap text-right tabular-nums">{amount ? formatCurrency(amount) : '—'}</TableCell>)}
                      <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">{formatCurrency(sum(amounts, (a) => a))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}

          <div className="sticky bottom-0 flex flex-col gap-3 border-t bg-background py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">Общо: <span className="font-semibold tabular-nums">{formatCurrency(total)}</span> за {formatPeriod(period)}</p>
            <div className="flex gap-2">
              <Button variant="outline" asChild><Link to="/assessments">Отказ</Link></Button>
              <Button onClick={() => void save()} disabled={isSaving || !isDate || chosen.length === 0} aria-busy={isSaving}>{isSaving && <Loader2 className="animate-spin" />}Начисли</Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
