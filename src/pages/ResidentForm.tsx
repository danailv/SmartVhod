import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { useData } from '../contexts/AuthContext'
import { RESIDENCY, optionsOf } from '../lib/labels'
import { saveResident } from '../lib/operations'
import { run } from '../lib/run'
import { byNumber, today } from '../lib/utils'
import { optionalChoice, optionalDate, optionalEmail, optionalPhone, optionalText, phone, text } from '../lib/validation'

const schema = z.object({
  firstName: text('Въведете име'),
  lastName: text('Въведете фамилия'),
  phone,
  email: optionalEmail,
  residencyStatus: z.enum(['owner', 'tenant', 'family', 'other']),
  apartmentId: optionalChoice,
  moveInDate: optionalDate,
  moveOutDate: optionalDate,
  emergencyContact: optionalText,
  emergencyPhone: optionalPhone,
})

export function ResidentForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { residents, apartments, buildings } = useData()
  const resident = residents.find((r) => r.id === id)
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: resident?.firstName ?? '', lastName: resident?.lastName ?? '', phone: resident?.phone ?? '', email: resident?.email ?? '',
      residencyStatus: resident?.residencyStatus ?? 'tenant', apartmentId: resident?.apartmentId ?? params.get('apartment') ?? '',
      moveInDate: resident ? resident.moveInDate ?? '' : today(), moveOutDate: resident?.moveOutDate ?? '',
      emergencyContact: resident?.emergencyContact ?? '', emergencyPhone: resident?.emergencyPhone ?? '',
    },
  })
  if (id && !resident) return <NotFoundCard back="/residents" title="Живущият не е намерен" />
  const label = (a: (typeof apartments)[number]) => (buildings.length > 1 ? `${a.number}, ${buildings.find((b) => b.id === a.buildingId)?.name}` : a.number)

  return (
    <FormPage
      form={form}
      title={resident ? 'Редакция на живущ' : 'Нов живущ'}
      back="/residents"
      onSubmit={(values) => {
        if (run((tx) => saveResident(tx, values, id), 'Живущият е записан').ok) navigate('/residents')
      }}
    >
      <FormGrid>
        <FormInput name="firstName" label="Име" />
        <FormInput name="lastName" label="Фамилия" />
        <FormInput name="phone" label="Телефон" type="tel" />
        <FormInput name="email" label="Имейл (по избор)" type="email" />
        <FormSelect name="apartmentId" label="Апартамент" options={[{ value: '', label: 'Без апартамент' }, ...[...apartments].sort(byNumber).map((a) => ({ value: a.id, label: label(a) }))]} />
        <FormSelect name="residencyStatus" label="Живее като" options={optionsOf(RESIDENCY)} />
        <FormInput name="moveInDate" label="Настанен на" type="date" />
        <FormInput name="moveOutDate" label="Напуснал на (по избор)" type="date" />
        <FormInput name="emergencyContact" label="Контакт при спешност (по избор)" />
        <FormInput name="emergencyPhone" label="Телефон за спешност (по избор)" type="tel" />
      </FormGrid>
    </FormPage>
  )
}
