import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormCheckbox, FormGrid, FormInput, FormPage, FormSelect, FormTextarea } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { useData } from '../contexts/AuthContext'
import { CALCULATION, FEE_CATEGORY, optionsOf } from '../lib/labels'
import { saveFeeType } from '../lib/operations'
import { run } from '../lib/run'
import { optionalText, text } from '../lib/validation'

const schema = z.object({
  code: text('Въведете код').regex(/^[\p{L}\d_-]+$/u, 'Само букви, цифри, тире и долна черта').toUpperCase(),
  name: text('Въведете име'),
  description: optionalText,
  category: z.enum(['monthly', 'extraordinary', 'repair_fund', 'target_fund', 'penalty', 'other']),
  defaultCalculationMethod: z.enum(['fixed', 'per_person', 'ideal_parts', 'area', 'hybrid']),
  isActive: z.boolean(),
})

export function FeeForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const fee = useData().feeTypes.find((f) => f.id === id)
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      code: fee?.code ?? '', name: fee?.name ?? '', description: fee?.description ?? '', category: fee?.category ?? 'monthly',
      defaultCalculationMethod: fee?.defaultCalculationMethod ?? 'ideal_parts', isActive: fee?.isActive ?? true,
    },
  })
  if (id && !fee) return <NotFoundCard back="/fees" title="Таксата не е намерена" />

  return (
    <FormPage
      form={form}
      title={fee ? 'Редакция на такса' : 'Нова такса'}
      description="Сумите се задават отделно за всяка сграда, в „Правила по сгради“."
      back="/fees"
      onSubmit={(values) => { if (run((tx) => saveFeeType(tx, values, id), 'Таксата е записана').ok) navigate('/fees') }}
    >
      <FormGrid>
        <FormInput name="name" label="Име" placeholder="напр. Почистване" />
        <FormInput name="code" label="Код" placeholder="напр. CLEANING" />
        <FormSelect name="category" label="Вид" options={optionsOf(FEE_CATEGORY)} />
        <FormSelect name="defaultCalculationMethod" label="Обичайно изчисление" options={optionsOf(CALCULATION)} />
      </FormGrid>
      <FormTextarea name="description" label="Описание (по избор)" rows={3} />
      <FormCheckbox name="isActive" label="Таксата е активна" />
    </FormPage>
  )
}
