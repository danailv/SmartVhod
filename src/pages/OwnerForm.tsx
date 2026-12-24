import { useNavigate, useParams } from 'react-router-dom'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { FormCheckbox, FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { Button } from '../components/ui/button'
import { useData } from '../contexts/AuthContext'
import { ACQUISITION, optionsOf } from '../lib/labels'
import { saveOwner } from '../lib/operations'
import { run } from '../lib/run'
import { byNumber, today } from '../lib/utils'
import { choice, date, number, optionalDate, optionalEmail, optionalText, phone, text } from '../lib/validation'

const schema = z.object({
  firstName: text('Въведете име'),
  lastName: text('Въведете фамилия'),
  phone,
  email: optionalEmail,
  address: optionalText,
  idNumber: z.union([z.literal('').transform(() => undefined), z.string().regex(/^\d{10}$/, 'ЕГН и ЛНЧ са от 10 цифри')]),
  isCompany: z.boolean(),
  companyName: optionalText,
  vatNumber: optionalText,
  ownerships: z.array(z.object({
    ownershipId: z.string().optional(),
    apartmentId: choice('Изберете апартамент'),
    share: number(0.01, 100, 'Процент до 100'),
    startDate: date,
    endDate: optionalDate,
    acquisitionType: z.enum(['purchase', 'inheritance', 'donation', 'other']),
    documentNumber: optionalText,
  })),
}).refine((v) => !v.isCompany || v.companyName, { path: ['companyName'], message: 'Въведете име на фирмата' })

export function OwnerForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const data = useData()
  const owner = data.owners.find((o) => o.id === id)
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: owner?.firstName ?? '', lastName: owner?.lastName ?? '', phone: owner?.phone ?? '', email: owner?.email ?? '', address: owner?.address ?? '',
      idNumber: owner?.idNumber ?? '', isCompany: owner?.isCompany ?? false, companyName: owner?.companyName ?? '', vatNumber: owner?.vatNumber ?? '',
      ownerships: data.ownerships.filter((o) => o.ownerId === id).map((o) => ({
        ownershipId: o.id as string | undefined, apartmentId: o.apartmentId, share: o.share as unknown, startDate: o.startDate, endDate: o.endDate ?? '',
        acquisitionType: o.acquisitionType, documentNumber: o.documentNumber ?? '',
      })),
    },
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'ownerships' })
  const isCompany = useWatch({ control: form.control, name: 'isCompany' })
  if (id && !owner) return <NotFoundCard back="/owners" title="Собственикът не е намерен" />

  const buildingName = (buildingId: string) => data.buildings.find((b) => b.id === buildingId)?.name
  const apartmentOptions = [...data.apartments].sort(byNumber).map((a) => ({ value: a.id, label: data.buildings.length > 1 ? `${a.number}, ${buildingName(a.buildingId)}` : a.number }))

  return (
    <FormPage
      form={form}
      title={owner ? 'Редакция на собственик' : 'Нов собственик'}
      back={owner ? `/owners/${id}` : '/owners'}
      onSubmit={({ ownerships, ...values }) => {
        const result = run((tx) => saveOwner(tx, values, ownerships.map(({ ownershipId, ...o }) => ({ ...o, id: ownershipId })), id), 'Собственикът е записан')
        if (result.ok) navigate(`/owners/${result.value.id}`)
      }}
    >
      <FormCheckbox name="isCompany" label="Собственикът е фирма" />
      {isCompany && <FormGrid><FormInput name="companyName" label="Име на фирмата" /><FormInput name="vatNumber" label="ЕИК / ДДС номер" /></FormGrid>}
      <FormGrid>
        <FormInput name="firstName" label={isCompany ? 'Име на представителя' : 'Име'} />
        <FormInput name="lastName" label="Фамилия" />
        <FormInput name="phone" label="Телефон" type="tel" />
        <FormInput name="email" label="Имейл (по избор)" type="email" />
        <FormInput name="address" label="Адрес за кореспонденция (по избор)" />
        {!isCompany && <FormInput name="idNumber" label="ЕГН / ЛНЧ (по избор)" inputMode="numeric" maxLength={10} />}
      </FormGrid>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-medium">Имоти</legend>
        {fields.map((field, index) => (
          <div key={field.id} className="space-y-4 rounded-md border p-4">
            <FormGrid>
              <FormSelect name={`ownerships.${index}.apartmentId`} label="Апартамент" options={apartmentOptions} />
              <FormInput name={`ownerships.${index}.share`} label="Дял от апартамента (%)" type="number" step="0.01" />
              <FormInput name={`ownerships.${index}.startDate`} label="Собственик от" type="date" />
              <FormInput name={`ownerships.${index}.endDate`} label="Собственик до (по избор)" type="date" />
              <FormSelect name={`ownerships.${index}.acquisitionType`} label="Придобит чрез" options={optionsOf(ACQUISITION)} />
              <FormInput name={`ownerships.${index}.documentNumber`} label="Документ № (по избор)" />
            </FormGrid>
            <Button type="button" variant="ghost" size="sm" onClick={() => remove(index)}><Trash2 /> Премахни</Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ ownershipId: undefined, apartmentId: '', share: 100, startDate: today(), endDate: '', acquisitionType: 'purchase', documentNumber: '' })}><Plus /> Добави имот</Button>
      </fieldset>
    </FormPage>
  )
}
