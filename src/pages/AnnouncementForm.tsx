import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useBuildingOptions } from '../components/common/filters'
import { FormCheckbox, FormGrid, FormInput, FormPage, FormSelect, FormTextarea } from '../components/common/form'
import { NotFoundCard } from '../components/common/page'
import { useData } from '../contexts/AuthContext'
import { ANNOUNCEMENT_TYPE, optionsOf } from '../lib/labels'
import { saveAnnouncement } from '../lib/operations'
import { run } from '../lib/run'
import { toDateString } from '../lib/utils'
import { choice, optionalDate, text } from '../lib/validation'
import type { UserRole } from '../types/entities'

const AUDIENCE: Record<string, { label: string; roles: UserRole[] }> = {
  all: { label: 'Всички', roles: [] },
  owners: { label: 'Собственици и управителен съвет', roles: ['owner', 'board_member'] },
  occupants: { label: 'Собственици и живущи', roles: ['owner', 'resident'] },
  board: { label: 'Само управителен съвет', roles: ['board_member'] },
}
const audienceOf = (roles: UserRole[]) => Object.keys(AUDIENCE).find((key) => [...AUDIENCE[key]!.roles].sort().join() === [...roles].sort().join())

const schema = z.object({
  buildingId: choice('Изберете сграда'),
  title: text('Въведете заглавие'),
  content: text('Въведете текст'),
  type: z.enum(['info', 'warning', 'urgent', 'meeting', 'payment', 'maintenance']),
  audience: choice(),
  isPinned: z.boolean(),
  expiresAt: optionalDate,
})

export function AnnouncementForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const buildingOptions = useBuildingOptions()
  const announcement = useData().announcements.find((a) => a.id === id)
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      buildingId: announcement?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''), title: announcement?.title ?? '', content: announcement?.content ?? '',
      type: announcement?.type ?? 'info', audience: (announcement && audienceOf(announcement.targetRoles)) ?? 'all', isPinned: announcement?.isPinned ?? false,
      expiresAt: announcement?.expiresAt ? toDateString(new Date(announcement.expiresAt)) : '',
    },
  })
  if (id && !announcement) return <NotFoundCard back="/announcements" title="Обявлението не е намерено" />

  return (
    <FormPage
      form={form}
      title={announcement ? 'Редакция на обявление' : 'Ново обявление'}
      back="/announcements"
      submitLabel={announcement ? 'Запази' : 'Публикувай'}
      onSubmit={({ audience, expiresAt, ...values }) => {
        const input = { ...values, targetRoles: AUDIENCE[audience]!.roles, expiresAt: expiresAt && new Date(`${expiresAt}T23:59:59`).toISOString() }
        if (run((tx) => saveAnnouncement(tx, input, id), announcement ? 'Обявлението е записано' : 'Обявлението е публикувано').ok) navigate('/announcements')
      }}
    >
      <FormInput name="title" label="Заглавие" />
      <FormTextarea name="content" label="Текст" rows={6} />
      <FormGrid>
        <FormSelect name="buildingId" label="Сграда" options={buildingOptions} />
        <FormSelect name="audience" label="Кой го вижда" options={optionsOf(AUDIENCE)} />
        <FormSelect name="type" label="Вид" options={optionsOf(ANNOUNCEMENT_TYPE)} />
        <FormInput name="expiresAt" label="Показва се до (по избор)" type="date" />
      </FormGrid>
      <FormCheckbox name="isPinned" label="Закачи най-отгоре" />
    </FormPage>
  )
}
