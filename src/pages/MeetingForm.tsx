import { useNavigate, useParams } from 'react-router-dom'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { useBuildingOptions } from '../components/common/filters'
import { FormGrid, FormInput, FormPage, FormSelect, FormTextarea } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { Button } from '../components/ui/button'
import { useData } from '../contexts/AuthContext'
import { MAJORITY, MEETING_TYPE, QUORUM, optionsOf } from '../lib/labels'
import { emptyAgendaItem, saveMeeting } from '../lib/operations'
import { run } from '../lib/run'
import { toDateString } from '../lib/utils'
import { choice, number, optionalText, text } from '../lib/validation'

const schema = z.object({
  title: text('Въведете заглавие'),
  buildingId: choice('Изберете сграда'),
  meetingType: z.enum(['ordinary', 'extraordinary']),
  scheduledAt: z.string().min(1, 'Изберете дата и час').transform((v) => new Date(v).toISOString()),
  location: text('Въведете място'),
  description: optionalText,
  quorumType: z.enum(['simple_majority', 'two_thirds', 'custom']),
  customPercentage: number(1, 100),
  agendaItems: z.array(z.object({
    id: z.string(), title: text('Въведете точка'), description: optionalText, type: z.enum(['info', 'vote']),
    majority: z.enum(['half_represented', 'half_total', 'two_thirds_total']),
  })).min(1),
})

const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  return `${toDateString(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function MeetingForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { meetings } = useData()
  const buildingOptions = useBuildingOptions()
  const meeting = meetings.find((m) => m.id === id)
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: meeting?.title ?? '', buildingId: meeting?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''),
      meetingType: meeting?.meetingType ?? 'ordinary', scheduledAt: meeting ? toLocalInput(meeting.scheduledAt) : '', location: meeting?.location ?? '',
      description: meeting?.description ?? '', quorumType: meeting?.quorumRule.type ?? 'two_thirds', customPercentage: (meeting?.quorumRule.customPercentage ?? 50) as unknown,
      agendaItems: (meeting?.agendaItems ?? [emptyAgendaItem()]).map((a) => ({ ...a, description: a.description ?? '' })),
    },
  })
  // The items have their own id, so the list key needs another name
  const { fields, append, remove, swap } = useFieldArray({ control: form.control, name: 'agendaItems', keyName: 'key' })
  const quorumType = useWatch({ control: form.control, name: 'quorumType' })
  const items = useWatch({ control: form.control, name: 'agendaItems' })
  if (id && !meeting) return <NotFoundCard back="/meetings" title="Събранието не е намерено" />

  return (
    <FormPage
      form={form}
      title={meeting ? 'Редакция на събрание' : 'Ново събрание'}
      description={meeting ? undefined : 'Записва се като чернова. Собствениците го виждат, след като го обявите.'}
      back={meeting ? `/meetings/${id}` : '/meetings'}
      onSubmit={({ quorumType: type, customPercentage, ...values }) => {
        const quorumRule = type === 'custom' ? { type, customPercentage } : { type }
        const result = run((tx) => saveMeeting(tx, { ...values, quorumRule }, id), 'Събранието е записано')
        if (result.ok) navigate(`/meetings/${result.value.id}`)
      }}
    >
      <FormInput name="title" label="Заглавие" placeholder="напр. Годишно общо събрание" />
      <FormGrid>
        <FormSelect name="buildingId" label="Сграда" options={buildingOptions} />
        <FormSelect name="meetingType" label="Вид" options={optionsOf(MEETING_TYPE)} />
        <FormInput name="scheduledAt" label="Дата и час" type="datetime-local" />
        <FormInput name="location" label="Място" />
        <FormSelect name="quorumType" label="Необходим кворум" options={optionsOf(QUORUM)} />
        {quorumType === 'custom' && <FormInput name="customPercentage" label="Процент идеални части" type="number" step="0.01" min={1} max={100} />}
      </FormGrid>
      <FormTextarea name="description" label="Описание (по избор)" rows={3} />
      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-medium">Дневен ред</legend>
        {fields.map((field, index) => (
          <div key={field.key} className="space-y-4 rounded-md border p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Точка {index + 1}</span>
              <div>
                <Button type="button" variant="ghost" size="icon" disabled={index === 0} onClick={() => swap(index, index - 1)} aria-label="Премести нагоре"><ArrowUp /></Button>
                <Button type="button" variant="ghost" size="icon" disabled={index === fields.length - 1} onClick={() => swap(index, index + 1)} aria-label="Премести надолу"><ArrowDown /></Button>
                <Button type="button" variant="ghost" size="icon" disabled={fields.length === 1} onClick={() => remove(index)} aria-label="Премахни точката"><Trash2 /></Button>
              </div>
            </div>
            <FormInput name={`agendaItems.${index}.title`} label="Заглавие" />
            <FormTextarea name={`agendaItems.${index}.description`} label="Пояснение (по избор)" rows={2} />
            <FormGrid>
              <FormSelect name={`agendaItems.${index}.type`} label="Вид" options={[{ value: 'vote', label: 'Гласуване' }, { value: 'info', label: 'Само информация' }]} />
              {items[index]?.type === 'vote' && <FormSelect name={`agendaItems.${index}.majority`} label="Приема се с" options={optionsOf(MAJORITY)} />}
            </FormGrid>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ ...emptyAgendaItem(), description: '' })}><Plus /> Добави точка</Button>
      </fieldset>
    </FormPage>
  )
}
