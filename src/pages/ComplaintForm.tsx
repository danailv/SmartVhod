import { useNavigate } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useBuildingOptions } from '../components/common/filters'
import { FormGrid, FormInput, FormPage, FormSelect, FormTextarea } from '../components/common/form'
import { useData, useUser } from '../contexts/AuthContext'
import { COMPLAINT_CATEGORY, COMPLAINT_PRIORITY, optionsOf } from '../lib/labels'
import { createComplaint } from '../lib/operations'
import { run } from '../lib/run'
import { byNumber } from '../lib/utils'
import { choice, optionalChoice, text } from '../lib/validation'

const schema = z.object({
  buildingId: choice('Изберете сграда'),
  apartmentId: optionalChoice,
  title: text('Въведете заглавие'),
  description: text('Опишете проблема'),
  category: z.enum(['maintenance', 'noise', 'cleanliness', 'safety', 'parking', 'other']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
})

export function ComplaintForm() {
  const navigate = useNavigate()
  const { apartments } = useData()
  const { role } = useUser()
  const buildingOptions = useBuildingOptions()
  const own = role === 'owner' || role === 'resident' ? apartments[0] : undefined
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      buildingId: own?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''), apartmentId: own?.id ?? '', title: '', description: '',
      category: 'maintenance' as const, priority: 'medium' as const,
    },
  })
  const buildingId = useWatch({ control: form.control, name: 'buildingId' })

  return (
    <FormPage form={form} title="Нов сигнал" back="/complaints" submitLabel="Изпрати"
      onSubmit={(values) => { if (run((tx) => createComplaint(tx, values), 'Сигналът е изпратен').ok) navigate('/complaints') }}>
      <FormInput name="title" label="Заглавие" placeholder="напр. Не свети лампата на етаж 3" />
      <FormTextarea name="description" label="Описание" rows={5} />
      <FormGrid>
        <FormSelect name="category" label="Категория" options={optionsOf(COMPLAINT_CATEGORY)} />
        <FormSelect name="priority" label="Приоритет" options={optionsOf(COMPLAINT_PRIORITY)} />
        <FormSelect name="buildingId" label="Сграда" options={buildingOptions} onChange={() => form.setValue('apartmentId', '')} />
        <FormSelect name="apartmentId" label="Апартамент (по избор)" disabled={!buildingId} options={[{ value: '', label: 'Общи части' }, ...apartments.filter((a) => a.buildingId === buildingId).sort(byNumber).map((a) => ({ value: a.id, label: a.number }))]} />
      </FormGrid>
    </FormPage>
  )
}
