import { useNavigate, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormCheckbox, FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { Button } from '../components/ui/button'
import { useData } from '../contexts/AuthContext'
import { PAYMENT_METHOD, optionsOf } from '../lib/labels'
import { openCharges, registerPayment } from '../lib/operations'
import { run } from '../lib/run'
import { apartmentOwners, ownerName } from '../lib/selectors'
import { byNumber, formatCurrency, formatDate, formatPeriod, sum, today } from '../lib/utils'
import { choice, date, euros, money, optionalMoney, optionalText, text } from '../lib/validation'
import type { PaymentMethod } from '../types/entities'

const schema = z.object({
  apartmentId: choice('Изберете апартамент'),
  payerName: text('Въведете платец'),
  amount: money,
  paymentDate: date.refine((d) => d <= today(), 'Датата е в бъдещето'),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'card', 'other']),
  cashAccountId: choice('Изберете каса или сметка'),
  reference: optionalText,
  manual: z.boolean(),
  // A charge that is left empty is simply not paid
  allocations: z.record(z.string(), z.preprocess((value) => value ?? 0, optionalMoney)),
})

export function PaymentForm() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const data = useData()

  const payerOf = (apartmentId: string) => ownerName(apartmentOwners(data, apartmentId)[0]).replace('—', '')
  const accountsOf = (apartmentId: string) => {
    const buildingId = data.apartments.find((a) => a.id === apartmentId)?.buildingId
    return data.cashAccounts.filter((a) => a.buildingId === buildingId && a.isActive)
  }
  // Cash goes to a cash box, everything else to a bank account
  const accountFor = (apartmentId: string, method: PaymentMethod) => {
    const accounts = accountsOf(apartmentId)
    return (accounts.find((a) => a.type === (method === 'cash' ? 'cash' : 'bank')) ?? accounts[0])?.id ?? ''
  }

  const initial = data.apartments.some((a) => a.id === params.get('apartment')) ? params.get('apartment')! : ''
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      apartmentId: initial, payerName: initial && payerOf(initial), amount: '' as unknown, paymentDate: today(), paymentMethod: 'cash' as const,
      cashAccountId: initial && accountFor(initial, 'cash'), reference: '', manual: false, allocations: {} as Record<string, unknown>,
    },
  })
  const { control, setValue, getValues } = form
  const [apartmentId, manual, amount, allocations] = useWatch({ control, name: ['apartmentId', 'manual', 'amount', 'allocations'] })
  const charges = apartmentId ? openCharges(data, data.ledger, apartmentId) : []
  const due = sum(charges, (c) => c.due)
  const cents = Math.round(Number(amount) * 100) || 0
  const allocated = sum(charges, (c) => Math.round(Number(allocations[c.item.id] ?? 0) * 100) || 0)

  let left = cents
  const automatic = new Map(charges.map((c) => {
    const part = Math.min(left, c.due)
    left -= part
    return [c.item.id, part]
  }))

  return (
    <FormPage
      form={form}
      title="Ново плащане"
      back="/payments"
      submitLabel="Запиши плащането"
      onSubmit={({ manual: isManual, allocations: parts, ...values }) => {
        const result = run((tx) => registerPayment(tx, {
          ...values,
          allocations: isManual ? charges.map((c) => ({ assessmentItemId: c.item.id, amount: parts[c.item.id] ?? 0 })) : undefined,
        }), 'Плащането е записано')
        if (result.ok) navigate(`/payments/${result.value.id}`)
      }}
    >
      <FormGrid>
        <FormSelect
          name="apartmentId"
          label="Апартамент"
          options={[...data.apartments].sort(byNumber).map((a) => ({ value: a.id, label: [a.number, payerOf(a.id), data.buildings.length > 1 && data.buildings.find((b) => b.id === a.buildingId)?.name].filter(Boolean).join(', ') }))}
          onChange={(id) => {
            setValue('payerName', payerOf(id), { shouldValidate: true })
            setValue('cashAccountId', accountFor(id, getValues('paymentMethod')))
            setValue('allocations', {})
          }}
        />
        <FormInput name="payerName" label="Платец" />
        <div>
          <FormInput name="amount" label="Сума (€)" type="number" step="0.01" min={0} />
          {due > 0 && <Button type="button" variant="link" size="sm" className="h-auto px-0 pt-1.5" onClick={() => setValue('amount', euros(due), { shouldValidate: true })}>Цялото задължение: {formatCurrency(due)}</Button>}
        </div>
        <FormInput name="paymentDate" label="Дата" type="date" max={today()} />
        <FormSelect name="paymentMethod" label="Начин на плащане" options={optionsOf(PAYMENT_METHOD)} onChange={(method) => setValue('cashAccountId', accountFor(getValues('apartmentId'), method as PaymentMethod))} />
        <FormSelect name="cashAccountId" label="Постъпва в" disabled={!apartmentId} options={accountsOf(apartmentId).map((a) => ({ value: a.id, label: a.name }))} />
        <FormInput name="reference" label="Основание (по избор)" />
      </FormGrid>

      {apartmentId && (
        <section className="rounded-md border text-sm">
          <h2 className="border-b px-4 py-3 font-medium">Неплатени задължения</h2>
          {charges.length === 0 ? <p className="px-4 py-6 text-muted-foreground">Няма неплатени задължения. Плащането остава като аванс и покрива следващите такси.</p> : (
            <div className="space-y-3 p-4">
              <FormCheckbox name="manual" label="Сам избирам кои задължения се плащат" />
              {!manual && <p className="text-muted-foreground">Плащането покрива първо най-старите задължения.</p>}
              <ul className="divide-y">
                {charges.map(({ item, assessment, due: itemDue }) => {
                  const label = `${data.feeTypes.find((f) => f.id === assessment.feeTypeId)?.name}, ${formatPeriod(assessment.period)}`
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-4 py-2">
                      <span>{label}<span className="block text-xs text-muted-foreground">Дължими {formatCurrency(itemDue)}, падеж {formatDate(assessment.dueDate)}</span></span>
                      {manual
                        ? <div className="w-28 shrink-0"><FormInput name={`allocations.${item.id}`} type="number" step="0.01" min={0} max={itemDue / 100} aria-label={`Сума за ${label}`} /></div>
                        : <span className="shrink-0 tabular-nums">{formatCurrency(automatic.get(item.id) ?? 0)}</span>}
                    </li>
                  )
                })}
              </ul>
              {manual && allocated > cents && <p className="text-destructive" role="alert">Разпределени са {formatCurrency(allocated)}, а плащането е {formatCurrency(cents)}.</p>}
            </div>
          )}
          {cents > 0 && <p className="flex justify-between border-t px-4 py-3"><span>Остава като аванс</span><span className="tabular-nums">{formatCurrency(Math.max(0, manual ? cents - allocated : left))}</span></p>}
        </section>
      )}
    </FormPage>
  )
}
