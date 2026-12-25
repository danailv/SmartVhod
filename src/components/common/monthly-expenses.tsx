import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CircleStop, Pencil, Repeat } from 'lucide-react'
import { z } from 'zod'
import { useData, useUser } from '../../contexts/AuthContext'
import { EXPENSE_CATEGORY, optionsOf } from '../../lib/labels'
import { run } from '../../lib/run'
import { formatCurrency, formatPeriod } from '../../lib/utils'
import { choice, euros, integer, money, optionalChoice, optionalMoney, text } from '../../lib/validation'
import type { RecurringExpense } from '../../types/entities'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { useConfirm } from './confirm'
import { FormDialog, FormGrid, FormInput, FormSelect } from './form'
import { EmptyState } from './page'

/** The expenses that are added again every month */
export function MonthlyExpenses() {
  const { recurringExpenses, suppliers } = useData()
  const { canEdit } = useUser()
  const editable = canEdit('expenses')
  const confirm = useConfirm()
  const [editing, setEditing] = useState<RecurringExpense>()
  const rows = [...recurringExpenses].sort((a, b) => a.description.localeCompare(b.description, 'bg'))

  const stop = async (row: RecurringExpense) => {
    const answer = await confirm({ title: `Спиране на „${row.description}“?`, description: 'Повече няма да се добавя всеки месец. Вече добавените разходи остават.', confirmLabel: 'Спри', destructive: true })
    if (answer !== undefined) await run('stopRecurring', [row.id], 'Разходът вече няма да се добавя')
  }

  return (
    <Card>
      {rows.length === 0 ? (
        <EmptyState icon={Repeat} title="Още няма месечни разходи.">
          {editable && <p>Отбележете „Повтаря се всеки месец“, когато въвеждате нов разход, или натиснете „Повтаряй всеки месец“ в някой от вече въведените.</p>}
        </EmptyState>
      ) : (
        <Table>
          <TableHeader><TableRow><TableHead>Описание</TableHead><TableHead>Вид</TableHead><TableHead>Срок</TableHead><TableHead>Следващ</TableHead><TableHead className="text-right">Сума</TableHead>{editable && <TableHead><span className="sr-only">Действия</span></TableHead>}</TableRow></TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.description}<span className="block text-xs font-normal text-muted-foreground">{suppliers.find((s) => s.id === row.supplierId)?.name}</span></TableCell>
                <TableCell>{EXPENSE_CATEGORY[row.category]}</TableCell>
                <TableCell>{row.dueDay ? `до ${row.dueDay} число` : '—'}</TableCell>
                <TableCell>{formatPeriod(row.nextPeriod)}</TableCell>
                <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">{formatCurrency(row.amount + row.vatAmount)}</TableCell>
                {editable && (
                  <TableCell className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(row)} aria-label={`Редакция на ${row.description}`}><Pencil /></Button>
                    <Button variant="ghost" size="icon" onClick={() => stop(row)} aria-label={`Спри ${row.description}`} title="Спри"><CircleStop /></Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing && <MonthlyDialog row={editing} onClose={() => setEditing(undefined)} />}
    </Card>
  )
}

const schema = z.object({
  description: text('Опишете разхода'),
  category: z.enum(['utility', 'cleaning', 'elevator', 'maintenance', 'repair', 'management', 'insurance', 'legal', 'other']),
  supplierId: optionalChoice,
  amount: money,
  vatAmount: optionalMoney,
  dueDay: z.union([z.literal('').transform(() => undefined), integer(1, 31)]),
  cashAccountId: choice('Изберете каса или сметка'),
})

function MonthlyDialog({ row, onClose }: { row: RecurringExpense; onClose: () => void }) {
  const data = useData()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      description: row.description, category: row.category, supplierId: row.supplierId ?? '', amount: euros(row.amount) as unknown,
      vatAmount: euros(row.vatAmount) as unknown, dueDay: (row.dueDay ?? '') as unknown, cashAccountId: row.cashAccountId,
    },
  })
  return (
    <FormDialog form={form} title="Месечен разход" description="Промяната важи за следващите месеци. Вече добавените разходи не се променят." onClose={onClose} onSubmit={async (values) => {
      if ((await run('saveRecurring', [{ ...values, buildingId: row.buildingId }, row.id], 'Месечният разход е записан')).ok) onClose()
    }}>
      <FormInput name="description" label="Описание" />
      <FormGrid>
        <FormSelect name="category" label="Вид" options={optionsOf(EXPENSE_CATEGORY)} />
        <FormSelect name="supplierId" label="Доставчик (по избор)" options={[{ value: '', label: 'Без доставчик' }, ...data.suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
        <FormInput name="amount" label="Сума без ДДС (€)" type="number" step="0.01" min={0} />
        <FormInput name="vatAmount" label="ДДС (€)" type="number" step="0.01" min={0} />
        <FormInput name="dueDay" label="Плаща се до кое число (по избор)" type="number" min={1} max={31} />
        <FormSelect name="cashAccountId" label="Плаща се от" options={data.cashAccounts.filter((a) => a.buildingId === row.buildingId && a.isActive).map((a) => ({ value: a.id, label: a.name }))} />
      </FormGrid>
    </FormDialog>
  )
}
