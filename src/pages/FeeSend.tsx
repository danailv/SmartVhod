import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AmountsPreview } from '../components/common/fees'
import { FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { useData } from '../contexts/AuthContext'
import { DISTRIBUTION, optionsOf } from '../lib/labels'
import { calculateAssessment, describeRates, feeRule, type AssessmentInput } from '../lib/operations'
import { run } from '../lib/run'
import { currentPeriod, endOfPeriod, formatPeriod, sum } from '../lib/utils'
import { date, money, period } from '../lib/validation'

const schema = z.discriminatedUnion('mode', [
  z.object({ period, dueDate: date, mode: z.literal('price'), total: z.unknown(), by: z.unknown() }),
  z.object({ period, dueDate: date, mode: z.literal('split'), total: money, by: z.enum(['ideal_parts', 'equal', 'area', 'per_person']) }),
])

/** Sends one fee for any month, with its own price or with another total */
export function FeeSend() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const data = useData()
  const fee = data.feeTypes.find((f) => f.id === id)
  const rule = feeRule(data, id)
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { period: currentPeriod(), dueDate: endOfPeriod(currentPeriod()), mode: rule ? 'price' : 'split', total: '', by: 'per_person' },
  })
  const values = useWatch({ control: form.control })
  const { setValue } = form
  useEffect(() => {
    if (period.safeParse(values.period).success) setValue('dueDate', endOfPeriod(values.period!))
  }, [values.period, setValue])
  if (!fee) return <NotFoundCard back="/fees" title="Таксата не е намерена" />

  const toInput = (v: z.output<typeof schema>): AssessmentInput =>
    ({ buildingId: data.buildings[0]!.id, feeTypeId: id, period: v.period, dueDate: v.dueDate, split: v.mode === 'split' ? { total: v.total, by: v.by } : undefined })
  const parsed = schema.safeParse(values)
  const wasSent = data.assessments.some((a) => a.feeTypeId === id && a.period === values.period && a.status === 'published')
  let items: ReturnType<typeof calculateAssessment>['items'] | undefined
  let problem = wasSent && values.period ? `Таксата за ${formatPeriod(values.period)} вече е изпратена.` : undefined
  if (parsed.success && !wasSent) {
    try {
      items = calculateAssessment(data, toInput(parsed.data)).items
    } catch (error) {
      problem = (error as Error).message
    }
  }

  return (
    <FormPage
      form={form}
      title={`Изпращане на „${fee.name}“`}
      back={`/fees/${id}`}
      submitLabel="Изпрати на всички"
      onSubmit={async (output) => {
        const result = await run('generateAssessment', [toInput(output), items && sum(items, (i) => i.amount)], 'Таксата е изпратена на всички')
        if (result.ok) navigate(`/fees/sent/${result.value.id}`)
      }}
    >
      <FormGrid>
        <FormInput name="period" label="За месец" type="month" />
        <FormInput name="dueDate" label="Платима до" type="date" />
        {rule && <FormSelect name="mode" label="Сума" options={[{ value: 'price', label: `Обичайната: ${describeRates(rule.calculationMethod, rule)}` }, { value: 'split', label: 'Друга обща сума, само за този месец' }]} />}
      </FormGrid>
      {values.mode === 'split' && (
        <FormGrid>
          <FormInput name="total" label="Обща сума (€)" type="number" step="0.01" min={0} />
          <FormSelect name="by" label="Разделя се" options={optionsOf(DISTRIBUTION)} />
        </FormGrid>
      )}
      {items && <AmountsPreview title={values.period ? `Кой колко ще плати за ${formatPeriod(values.period)}` : ''} items={items} />}
      {problem && <p role="status" className="rounded-md border px-4 py-3 text-sm text-destructive">{problem}</p>}
    </FormPage>
  )
}
