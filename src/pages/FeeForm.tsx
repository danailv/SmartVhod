import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AmountsPreview } from '../components/common/fees'
import { FormGrid, FormInput, FormPage, FormSelect, FormTextarea } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { useData } from '../contexts/AuthContext'
import { CALCULATION, DISTRIBUTION, FEE_CATEGORY, optionsOf, REPEAT } from '../lib/labels'
import { calculateAssessment, calculateFee, feeRepeat, feeRule, firstSending, isFeeActive, isOneOff, type FeeInput, type Repeat } from '../lib/operations'
import { run } from '../lib/run'
import { currentPeriod, endOfPeriod, formatPeriod, sum } from '../lib/utils'
import { date, euros, optionalMoney, optionalText, text } from '../lib/validation'
import type { FeeCategory } from '../types/entities'

const schema = z.object({
  name: text('Въведете име'),
  description: optionalText,
  category: z.enum(['monthly', 'extraordinary', 'repair_fund', 'target_fund', 'penalty', 'other']),
  repeat: z.enum(['monthly', 'once', 'manual']),
  calculationMethod: z.enum(['fixed', 'per_person', 'ideal_parts', 'area', 'split', 'hybrid']),
  fixedAmount: optionalMoney,
  amountPerPerson: optionalMoney,
  amountPerDog: optionalMoney,
  amountPerIdealPart: optionalMoney,
  amountPerSqm: optionalMoney,
  total: optionalMoney,
  by: z.enum(['ideal_parts', 'equal', 'area', 'per_person']),
  dueDate: date,
})
const FIELD = { fixed: 'fixedAmount', per_person: 'amountPerPerson', ideal_parts: 'amountPerIdealPart', area: 'amountPerSqm', split: 'total', hybrid: 'fixedAmount' } as const

const hasPrice = (v: z.output<typeof schema>) => (v.calculationMethod === 'split' ? v.total > 0 : calculateFee(v.calculationMethod, v, { idealParts: 1, area: 1, dogs: 1 }, 1) > 0)

const toInput = ({ total, by, ...values }: z.output<typeof schema>): FeeInput =>
  ({ ...values, split: values.calculationMethod === 'split' ? { total, by } : undefined })

/** One form for the fee, its price and the first sending */
export function FeeForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const data = useData()
  const fee = data.feeTypes.find((f) => f.id === id)
  const rule = id ? feeRule(data, id) : undefined
  const period = currentPeriod()
  const price = (cents?: number) => (cents ? euros(cents) : '')
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: fee?.name ?? '', description: fee?.description ?? '', category: fee?.category ?? 'monthly', repeat: fee ? feeRepeat(fee, rule) : 'monthly',
      calculationMethod: rule?.calculationMethod ?? fee?.defaultCalculationMethod ?? 'per_person',
      fixedAmount: price(rule?.fixedAmount), amountPerPerson: price(rule?.amountPerPerson), amountPerDog: price(rule?.amountPerDog),
      amountPerIdealPart: price(rule?.amountPerIdealPart), amountPerSqm: price(rule?.amountPerSqm), total: price(rule?.split?.total), by: rule?.split?.by ?? 'per_person',
      dueDate: endOfPeriod(period),
    },
  })
  const values = useWatch({ control: form.control })
  if (id && !fee) return <NotFoundCard back="/fees" title="Таксата не е намерена" />

  const repeat = values.repeat ?? 'monthly'
  const method = values.calculationMethod ?? 'per_person'
  const uses = (value: string) => method === value || method === 'hybrid'
  const isActive = !fee || isFeeActive(fee, rule)
  const start = firstSending(data, repeat, id)
  const isDueNow = isActive && start === period

  // The amounts do not depend on the name, so they show before it is written
  const parsed = schema.safeParse({ ...values, name: values.name?.trim() || '-' })
  let items: ReturnType<typeof calculateAssessment>['items'] | undefined
  let problem: string | undefined
  if (isDueNow && parsed.success && hasPrice(parsed.data)) {
    const buildingId = data.buildings[0]!.id
    const draft = { ...toInput(parsed.data), id: '', createdAt: '', updatedAt: '', buildingId, feeTypeId: 'draft', isActive: true }
    try {
      items = calculateAssessment({ ...data, feeRules: [draft] }, { buildingId, feeTypeId: 'draft', period, dueDate: '' }).items
    } catch (error) {
      problem = (error as Error).message
    }
  }
  const note = !isActive ? 'Таксата е спряна и няма да се изпраща, докато не я пуснете отново.'
    : repeat === 'manual' ? 'Няма да се изпраща сама. След като я запишете, натиснете „Изпрати“ в страницата ѝ, когато решите.'
    : start === undefined ? 'Вече е изпратена и няма да се изпрати повторно.'
    : start > period ? `Следващото изпращане е за ${formatPeriod(start)}` : undefined

  return (
    <FormPage
      form={form}
      title={fee ? 'Редакция на такса' : 'Нова такса'}
      description={fee ? 'Промените важат занапред. Вече изпратените такси остават същите.' : undefined}
      back={fee ? `/fees/${id}` : '/fees'}
      submitLabel={items ? 'Изпрати на всички' : 'Запази'}
      onSubmit={async (output) => {
        if (!hasPrice(output)) return form.setError(FIELD[output.calculationMethod], { message: 'Въведете сума' }, { shouldFocus: true })
        const sending = items && { dueDate: output.dueDate, total: sum(items, (i) => i.amount) }
        const result = await run('saveFee', [toInput(output), id, sending], sending ? 'Таксата е изпратена на всички' : 'Таксата е записана')
        if (result.ok) navigate(`/fees/${result.value.id}`)
      }}
    >
      <FormGrid>
        <FormInput name="name" label="Име на таксата" placeholder="напр. Почистване" />
        <FormSelect name="repeat" label="Колко често" options={optionsOf(REPEAT)}
          onChange={(value) => { if ((value === 'once') !== isOneOff({ category: form.getValues('category') as FeeCategory })) form.setValue('category', (value as Repeat) === 'once' ? 'extraordinary' : 'monthly') }} />
        <FormSelect name="calculationMethod" label="Как се плаща" options={optionsOf(CALCULATION)} />
        {uses('fixed') && <FormInput name="fixedAmount" label="Сума на апартамент (€)" type="number" step="0.01" min={0} />}
        {uses('per_person') && <FormInput name="amountPerPerson" label="Сума на живущ (€)" type="number" step="0.01" min={0} />}
        {uses('per_person') && <FormInput name="amountPerDog" label="Сума на куче (€)" type="number" step="0.01" min={0} hint="По избор. Например колкото за един живущ." />}
        {uses('ideal_parts') && <FormInput name="amountPerIdealPart" label="Сума на 1% идеални части (€)" type="number" step="0.01" min={0} />}
        {uses('area') && <FormInput name="amountPerSqm" label="Сума на кв.м (€)" type="number" step="0.01" min={0} />}
        {method === 'split' && <FormInput name="total" label="Обща сума (€)" type="number" step="0.01" min={0} hint="Например цялата сметка за вода." />}
        {method === 'split' && <FormSelect name="by" label="Разделя се" options={optionsOf(DISTRIBUTION)} />}
        {isDueNow && <FormInput name="dueDate" label="Платима до" type="date" hint={repeat === 'monthly' ? 'За следващите месеци е последният ден от месеца.' : undefined} />}
      </FormGrid>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-primary">Още настройки (по избор)</summary>
        <div className="mt-4 space-y-4">
          <FormSelect name="category" label="Вид" options={optionsOf(FEE_CATEGORY).filter((o) => isOneOff({ category: o.value as FeeCategory }) === (repeat === 'once'))} />
          <FormTextarea name="description" label="Описание" rows={2} />
        </div>
      </details>
      {items && <AmountsPreview title={`Кой колко ще плати за ${formatPeriod(period)}`} items={items} />}
      {problem && <p role="status" className="rounded-md border px-4 py-3 text-sm text-destructive">Сега не може да се изпрати: {problem}{repeat === 'monthly' ? ' Ако я запишете така, ще започне от следващия месец.' : ' Можете да я запишете и да я изпратите по-късно.'}</p>}
      {note && <p role="status" className="rounded-md border px-4 py-3 text-sm text-muted-foreground">{note}</p>}
    </FormPage>
  )
}
