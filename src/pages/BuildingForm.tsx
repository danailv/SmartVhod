import { useNavigate } from 'react-router-dom'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { Button } from '../components/ui/button'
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
  entrances: z.array(z.object({ entranceId: z.string().optional(), name: text('Въведете име') })).min(1),
})

export function BuildingForm() {
  const navigate = useNavigate()
  const { buildings, entrances, users } = useData()
  const building = buildings[0]
  const id = building?.id
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: building?.name ?? '', address: building?.address ?? '', city: building?.city ?? '', postalCode: building?.postalCode ?? '',
      totalFloors: building?.totalFloors ?? 1, managerId: building?.managerId ?? '',
      entrances: building ? entrances.filter((e) => e.buildingId === id).map((e) => ({ entranceId: e.id, name: e.name })) : [{ name: 'Вход А' }],
    },
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'entrances' })

  return (
    <FormPage
      form={form}
      title={building ? 'Редакция на сграда' : 'Въведете сградата'}
      description={building ? undefined : 'Апартаментите се добавят след това, колкото са необходими.'}
      back={building && '/building'}
      onSubmit={async ({ entrances: names, ...values }) => {
        const result = await run('saveBuilding', [values, names.map((e) => ({ id: e.entranceId, name: e.name })), id], 'Сградата е записана')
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
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium">Входове</legend>
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-start gap-2">
            <FormInput name={`entrances.${index}.name`} aria-label={`Вход ${index + 1}`} />
            <Button type="button" variant="ghost" size="icon" disabled={fields.length === 1} onClick={() => remove(index)} aria-label="Премахни входа"><Trash2 /></Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '' })}><Plus /> Добави вход</Button>
      </fieldset>
    </FormPage>
  )
}
