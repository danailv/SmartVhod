import { useNavigate } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useBuildingOptions } from '../components/common/filters'
import { FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { useData } from '../contexts/AuthContext'
import { DISTRIBUTION, optionsOf } from '../lib/labels'
import { calculateAssessment, generateAssessment, type AssessmentInput } from '../lib/operations'
import { run } from '../lib/run'
import { byNumber, currentPeriod, endOfPeriod, formatCurrency, sum } from '../lib/utils'
import { choice, date, money, period } from '../lib/validation'

const shared = { buildingId: choice('Изберете сграда'), feeTypeId: choice('Изберете такса'), period, dueDate: date }
const schema = z.discriminatedUnion('mode', [
  z.object({ ...shared, mode: z.literal('rule'), total: z.unknown(), by: z.unknown() }),
  z.object({ ...shared, mode: z.literal('split'), total: money, by: z.enum(['ideal_parts', 'equal', 'area', 'per_person']) }),
])

const toInput = (v: z.output<typeof schema>): AssessmentInput => ({
  buildingId: v.buildingId, feeTypeId: v.feeTypeId, period: v.period, dueDate: v.dueDate,
  split: v.mode === 'split' ? { total: v.total, by: v.by } : undefined,
})

export function AssessmentForm() {
  const navigate = useNavigate()
  const data = useData()
  const buildingOptions = useBuildingOptions()
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      buildingId: buildingOptions.length === 1 ? buildingOptions[0]!.value : '', feeTypeId: '', period: currentPeriod(), dueDate: endOfPeriod(currentPeriod()),
      mode: 'rule', total: '', by: 'ideal_parts',
    },
  })
  const values = useWatch({ control: form.control })
  const parsed = schema.safeParse(values)

  let preview: ReturnType<typeof calculateAssessment> | undefined
  let problem: string | undefined
  if (parsed.success) {
    try {
      preview = calculateAssessment(data, toInput(parsed.data))
    } catch (error) {
      problem = error instanceof Error ? error.message : undefined
    }
  }

  return (
    <FormPage
      form={form}
      title="Ново начисление"
      back="/assessments"
      submitLabel="Начисли"
      onSubmit={(output) => {
        const result = run((tx) => generateAssessment(tx, toInput(output)), 'Таксата е начислена')
        if (result.ok) navigate(`/assessments/${result.value.id}`)
      }}
    >
      <FormGrid>
        <FormSelect name="buildingId" label="Сграда" options={buildingOptions} />
        <FormSelect name="feeTypeId" label="Такса" options={data.feeTypes.filter((f) => f.isActive).map((f) => ({ value: f.id, label: f.name }))} />
        <FormInput name="period" label="За месец" type="month" />
        <FormInput name="dueDate" label="Платима до" type="date" />
        <FormSelect name="mode" label="Как се изчислява" options={[{ value: 'rule', label: 'По правилото на сградата' }, { value: 'split', label: 'Разпределяне на обща сума' }]} />
      </FormGrid>
      {values.mode === 'split' && (
        <FormGrid>
          <FormInput name="total" label="Обща сума (€)" type="number" step="0.01" min={0} />
          <FormSelect name="by" label="Разпределяне" options={optionsOf(DISTRIBUTION)} />
        </FormGrid>
      )}
      <section aria-live="polite" className="rounded-md border">
        <h2 className="border-b px-4 py-3 text-sm font-medium">Преглед на сумите</h2>
        {preview ? (
          <>
            <p className="px-4 pt-3 text-sm text-muted-foreground">{preview.formula}</p>
            <ul className="max-h-72 overflow-y-auto px-4 py-2 text-sm">
              {[...preview.items].sort((a, b) => byNumber(a.apartment, b.apartment)).map(({ apartment, amount }) => (
                <li key={apartment.id} className="flex justify-between py-1"><span>Ап. {apartment.number}</span><span className="tabular-nums">{formatCurrency(amount)}</span></li>
              ))}
            </ul>
            <p className="flex justify-between border-t px-4 py-3 text-sm font-semibold"><span>Общо за {preview.items.length} апартамента</span><span className="tabular-nums">{formatCurrency(sum(preview.items, (i) => i.amount))}</span></p>
          </>
        ) : (
          <p className={problem ? 'px-4 py-6 text-sm text-destructive' : 'px-4 py-6 text-sm text-muted-foreground'}>{problem ?? 'Попълнете полетата, за да видите сумата на всеки апартамент.'}</p>
        )}
      </section>
    </FormPage>
  )
}
