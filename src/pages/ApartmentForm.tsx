import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { BuildingField, useBuildingOptions } from '../components/common/filters'
import { FormGrid, FormInput, FormPage, FormSelect } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { Button } from '../components/ui/button'
import { useData } from '../contexts/AuthContext'
import { APARTMENT_STATUS, APARTMENT_TYPE, optionsOf } from '../lib/labels'
import { run } from '../lib/run'
import { currentOwnerships, ownerName } from '../lib/selectors'
import { choice, integer, number, optionalNumber, text } from '../lib/validation'

const schema = z.object({
  buildingId: choice('Изберете сграда'),
  entranceId: choice('Изберете вход'),
  number: text('Въведете номер'),
  floor: integer(-5, 60),
  roomCount: integer(0, 50),
  area: number(1, 10000),
  idealParts: optionalNumber(0.0001, 100, 'Въведете процент между 0 и 100'),
  type: z.enum(['residential', 'commercial', 'office', 'garage', 'storage']),
  status: z.enum(['occupied', 'vacant', 'renovation']),
  owners: z.array(z.object({ ownerId: choice('Изберете собственик'), share: number(0.01, 100, 'Процент до 100') })),
})

export function ApartmentForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const data = useData()
  const buildingOptions = useBuildingOptions()
  const apartment = data.apartments.find((a) => a.id === id)
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      buildingId: apartment?.buildingId ?? params.get('building') ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''),
      entranceId: apartment?.entranceId ?? (data.entrances.length === 1 ? data.entrances[0]!.id : ''), number: apartment?.number ?? '', floor: apartment?.floor ?? 1, roomCount: apartment?.roomCount ?? 2,
      area: apartment?.area ?? '', idealParts: apartment?.idealParts ?? '', type: apartment?.type ?? 'residential', status: apartment?.status ?? 'occupied',
      owners: apartment ? currentOwnerships(data, apartment.id).map((o) => ({ ownerId: o.ownerId, share: o.share as unknown })) : [],
    },
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'owners' })
  const buildingId = useWatch({ control: form.control, name: 'buildingId' })
  if (id && !apartment) return <NotFoundCard back="/apartments" title="Апартаментът не е намерен" />

  return (
    <FormPage
      form={form}
      title={apartment ? `Редакция на ап. ${apartment.number}` : 'Нов апартамент'}
      back={apartment ? `/apartments/${id}` : '/apartments'}
      onSubmit={async ({ owners, ...values }) => {
        const result = await run('saveApartment', [values, owners, id], 'Апартаментът е записан')
        if (result.ok) navigate(`/apartments/${result.value.id}`)
      }}
    >
      <FormGrid>
        <BuildingField options={buildingOptions} onChange={() => form.setValue('entranceId', '')} />
        <FormSelect name="entranceId" label="Вход" disabled={!buildingId} options={data.entrances.filter((e) => e.buildingId === buildingId).map((e) => ({ value: e.id, label: e.name }))} />
        <FormInput name="number" label="Номер" placeholder="напр. А-12" />
        <FormInput name="floor" label="Етаж" type="number" />
        <FormInput name="area" label="Площ (м²)" type="number" step="0.01" min={1} />
        <FormInput name="idealParts" label="Идеални части (%)" type="number" step="0.0001" min={0} hint="По избор. Ако не ги знаете, оставете празно и ги изчислете, когато добавите всички апартаменти." />
        <FormInput name="roomCount" label="Стаи" type="number" min={0} />
        <FormSelect name="type" label="Вид" options={optionsOf(APARTMENT_TYPE)} />
        <FormSelect name="status" label="Статус" options={optionsOf(APARTMENT_STATUS)} />
      </FormGrid>
      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-medium">Собственици</legend>
        <p className="text-sm text-muted-foreground">Премахнатите собственици остават в историята на апартамента.</p>
        {fields.map((field, index) => (
          <div key={field.id} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
            <FormSelect name={`owners.${index}.ownerId`} label="Собственик" options={data.owners.map((o) => ({ value: o.id, label: ownerName(o) }))} />
            <FormInput name={`owners.${index}.share`} label="Дял (%)" type="number" step="0.01" />
            <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} aria-label="Премахни собственика"><Trash2 /></Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ ownerId: '', share: fields.length ? '' : 100 })}><Plus /> Добави собственик</Button>
      </fieldset>
    </FormPage>
  )
}
