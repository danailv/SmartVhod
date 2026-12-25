import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { useData } from '../contexts/AuthContext'
import { run } from '../lib/run'
import { integer, optionalChoice, text } from '../lib/validation'

const schema = z.object({
  name: text('Въведете име'),
  address: text('Въведете адрес'),
  city: text('Въведете град'),
  postalCode: z.string().trim().regex(/^\d{4}$/, 'Кодът е от 4 цифри'),
  totalFloors: integer(1, 60),
  managerId: optionalChoice,
})

export function BuildingForm() {
  const navigate = useNavigate()
  const { buildings, users } = useData()
  const building = buildings[0]
  const id = building?.id
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: building?.name ?? '', address: building?.address ?? '', city: building?.city ?? '', postalCode: building?.postalCode ?? '',
      totalFloors: building?.totalFloors ?? 1, managerId: building?.managerId ?? '',
    },
  })

  return (
    <FormPage
      form={form}
      title={building ? 'Редакция на сграда' : 'Въведете сградата'}
      description={building ? undefined : 'Апартаментите се добавят след това, колкото са необходими.'}
      back={building && '/building'}
      onSubmit={async (values) => {
        const result = await run('saveBuilding', [values, id], 'Сградата е записана')
        if (result.ok) navigate('/building')
      }}
    >
      <FormInput name="name" label="Име" placeholder="напр. Блок 45" />
      <FormGrid>
        <FormInput name="address" label="Адрес" />
        <FormInput name="city" label="Град" />
        <FormInput name="postalCode" label="Пощенски код" inputMode="numeric" maxLength={4} />
        <FormInput name="totalFloors" label="Брой етажи" type="number" min={1} />
      </FormGrid>
      <FormSelect
        name="managerId"
        label="Домоуправител"
        options={[{ value: '', label: 'Без домоуправител' }, ...users.filter((u) => u.role === 'property_manager' && u.isActive).map((u) => ({ value: u.id, label: u.name }))]}
      />
    </FormPage>
  )
}
