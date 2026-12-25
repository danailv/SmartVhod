import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { z } from 'zod'
import { BuildingField, useBuildingOptions } from '../components/common/filters'
import { FormCheckbox, FormDialog, FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { Button } from '../components/ui/button'
import { useData } from '../contexts/AuthContext'
import { EXPENSE_CATEGORY, optionsOf } from '../lib/labels'
import { run } from '../lib/run'
import { formatCurrency, today } from '../lib/utils'
import { choice, date, euros, money, optionalChoice, optionalDate, optionalMoney, optionalPhone, optionalText, text } from '../lib/validation'

const schema = z.object({
  buildingId: choice('Изберете сграда'),
  description: text('Опишете разхода'),
  category: z.enum(['utility', 'cleaning', 'elevator', 'maintenance', 'repair', 'management', 'insurance', 'legal', 'other']),
  supplierId: optionalChoice,
  invoiceNumber: optionalText,
  amount: money,
  vatAmount: optionalMoney,
  date,
  dueDate: optionalDate,
  cashAccountId: choice('Изберете каса или сметка'),
  monthly: z.boolean(),
})

export function ExpenseForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const data = useData()
  const buildingOptions = useBuildingOptions()
  const [addingSupplier, setAddingSupplier] = useState(false)
  const expense = data.expenses.find((e) => e.id === id)
  const accountsOf = (buildingId: string) => data.cashAccounts.filter((a) => a.buildingId === buildingId && a.isActive)
  const initialBuilding = expense?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : '')
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      buildingId: initialBuilding, description: expense?.description ?? '', category: expense?.category ?? 'maintenance', supplierId: expense?.supplierId ?? '',
      invoiceNumber: expense?.invoiceNumber ?? '', amount: euros(expense?.amount) as unknown, vatAmount: euros(expense?.vatAmount ?? 0) as unknown,
      date: expense?.date ?? today(), dueDate: expense?.dueDate ?? '', cashAccountId: expense?.cashAccountId ?? accountsOf(initialBuilding)[0]?.id ?? '', monthly: false,
    },
  })
  const [buildingId, amount, vat] = useWatch({ control: form.control, name: ['buildingId', 'amount', 'vatAmount'] })
  const net = Number(amount) || 0
  if (id && !expense) return <NotFoundCard back="/expenses" title="Разходът не е намерен" />
  if (expense && expense.status !== 'pending') return <NotFoundCard back={`/expenses/${id}`} title="Само неплатен разход може да се редактира" />

  return (
    <>
      <FormPage
        form={form}
        title={expense ? `Редакция на ${expense.number}` : 'Нов разход'}
        description="Разходът се записва като неплатен. Парите излизат от касата, когато го платите."
        back={expense ? `/expenses/${id}` : '/expenses'}
        onSubmit={async ({ monthly, ...values }) => {
          const result = await run('saveExpense', [values, id, monthly], monthly ? 'Разходът е записан и ще се добавя всеки месец' : 'Разходът е записан')
          if (result.ok) navigate(`/expenses/${result.value.id}`)
        }}
      >
        <FormInput name="description" label="Описание" placeholder="напр. Вода" />
        <FormGrid>
          <BuildingField options={buildingOptions} onChange={(next) => form.setValue('cashAccountId', accountsOf(next)[0]?.id ?? '')} />
          <FormSelect name="category" label="Вид" options={optionsOf(EXPENSE_CATEGORY)} />
          <div>
            <FormSelect name="supplierId" label="Доставчик (по избор)" options={[{ value: '', label: 'Без доставчик' }, ...data.suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
            <Button type="button" variant="link" size="sm" className="h-auto px-0 pt-1.5" onClick={() => setAddingSupplier(true)}><Plus /> Нов доставчик</Button>
          </div>
          <FormInput name="invoiceNumber" label="Фактура № (по избор)" />
          <FormInput name="amount" label="Сума без ДДС (€)" type="number" step="0.01" min={0} />
          <div>
            <FormInput name="vatAmount" label="ДДС (€)" type="number" step="0.01" min={0} />
            {net > 0 && <Button type="button" variant="link" size="sm" className="h-auto px-0 pt-1.5" onClick={() => form.setValue('vatAmount', (net * 0.2).toFixed(2), { shouldValidate: true })}>Изчисли 20% ДДС</Button>}
          </div>
          <FormInput name="date" label="Дата на документа" type="date" />
          <FormInput name="dueDate" label="Срок за плащане (по избор)" type="date" />
          <FormSelect name="cashAccountId" label="Плаща се от" disabled={!buildingId} options={accountsOf(buildingId).map((a) => ({ value: a.id, label: `${a.name} (${formatCurrency(data.ledger.balanceByAccount.get(a.id) ?? 0)})` }))} />
        </FormGrid>
        {!expense && (
          <div className="space-y-1">
            <FormCheckbox name="monthly" label="Повтаря се всеки месец" />
            <p className="pl-6 text-sm text-muted-foreground">На 1-во число всеки месец се добавя нов неплатен разход със същата сума. Можете да го спрете по всяко време.</p>
          </div>
        )}
        <p className="flex justify-between rounded-md bg-muted px-4 py-3 text-sm font-medium"><span>Общо</span><span className="tabular-nums">{formatCurrency(Math.round((net + (Number(vat) || 0)) * 100))}</span></p>
      </FormPage>
      {addingSupplier && <SupplierDialog onClose={() => setAddingSupplier(false)} onSaved={(supplierId) => form.setValue('supplierId', supplierId)} />}
    </>
  )
}

const supplierSchema = z.object({ name: text('Въведете име'), vatNumber: optionalText, phone: optionalPhone, contactPerson: optionalText })

function SupplierDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const form = useForm({ resolver: zodResolver(supplierSchema), defaultValues: { name: '', vatNumber: '', phone: '', contactPerson: '' } })
  return (
    <FormDialog form={form} title="Нов доставчик" onClose={onClose} onSubmit={async (values) => {
      const result = await run('saveSupplier', [values], 'Доставчикът е добавен')
      if (result.ok) { onSaved(result.value.id); onClose() }
    }}>
      <FormInput name="name" label="Име" />
      <FormInput name="vatNumber" label="ЕИК / ДДС номер (по избор)" />
      <FormInput name="contactPerson" label="Лице за контакт (по избор)" />
      <FormInput name="phone" label="Телефон (по избор)" type="tel" />
    </FormDialog>
  )
}
