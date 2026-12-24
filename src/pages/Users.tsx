import { useState } from 'react'
import { useController, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { z } from 'zod'
import { FilterSelect } from '../components/common/filters'
import { FormDialog, FormInput, FormSelect } from '../components/common/form'
import { EmptyState, PageHeader, SearchInput, Toolbar } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Checkbox } from '../components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { ROLE, optionsOf } from '../lib/labels'
import { saveUser, setUserActive } from '../lib/operations'
import { run } from '../lib/run'
import { ownerName, userBuildings } from '../lib/selectors'
import { matches } from '../lib/utils'
import { email, optionalChoice, optionalPhone, text } from '../lib/validation'
import type { User } from '../types/entities'

export function Users() {
  const data = useData()
  const { user: me } = useUser()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [editing, setEditing] = useState<User | 'new'>()
  const rows = data.users.filter((u) => matches(query, u.name, u.email) && (!role || u.role === role))

  return (
    <div className="space-y-6">
      <PageHeader title="Потребители" actions={<Button onClick={() => setEditing('new')}><Plus /> Нов потребител</Button>} />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Име или имейл" />
        <FilterSelect label="Роля" all="Всички роли" options={optionsOf(ROLE)} value={role} onChange={setRole} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма потребители, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Роля</TableHead><TableHead>Сгради</TableHead><TableHead>Статус</TableHead><TableHead><span className="sr-only">Действия</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell><span className="font-medium">{u.name}</span><span className="block text-xs text-muted-foreground">{u.email}</span></TableCell>
                  <TableCell>{ROLE[u.role]}</TableCell>
                  <TableCell>{u.role === 'system_admin' ? 'Всички' : userBuildings(data, u).map((b) => b.name).join(', ') || '—'}</TableCell>
                  <TableCell><Badge variant={u.isActive ? 'success' : 'secondary'}>{u.isActive ? 'Активен' : 'Деактивиран'}</Badge></TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    {u.id !== me.id && <Button variant="ghost" size="sm" onClick={() => run((tx) => setUserActive(tx, u.id, !u.isActive), u.isActive ? 'Потребителят е деактивиран' : 'Потребителят е активиран')}>{u.isActive ? 'Деактивирай' : 'Активирай'}</Button>}
                    <Button variant="ghost" size="icon" onClick={() => setEditing(u)} aria-label={`Редакция на ${u.name}`}><Pencil /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {editing && <UserDialog user={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

const schema = z.object({
  name: text('Въведете име'),
  email,
  phone: optionalPhone,
  role: z.enum(['system_admin', 'property_manager', 'cashier', 'board_member', 'owner', 'resident', 'auditor']),
  buildingIds: z.array(z.string()),
  ownerId: optionalChoice,
  residentId: optionalChoice,
}).superRefine((v, context) => {
  if (v.role === 'owner' && !v.ownerId) context.addIssue({ code: 'custom', path: ['ownerId'], message: 'Изберете собственик' })
  if (v.role === 'resident' && !v.residentId) context.addIssue({ code: 'custom', path: ['residentId'], message: 'Изберете живущ' })
  if (!['owner', 'resident', 'system_admin'].includes(v.role) && !v.buildingIds.length) context.addIssue({ code: 'custom', path: ['buildingIds'], message: 'Изберете поне една сграда' })
})

function UserDialog({ user, onClose }: { user?: User; onClose: () => void }) {
  const { owners, residents } = useData()
  const { user: me } = useUser()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', role: user?.role ?? 'owner', buildingIds: user?.buildingIds ?? [], ownerId: user?.ownerId ?? '', residentId: user?.residentId ?? '' },
  })
  const role = useWatch({ control: form.control, name: 'role' })
  return (
    <FormDialog form={form} title={user ? 'Редакция на потребител' : 'Нов потребител'} description="Прототипът няма отделни пароли. Всички профили влизат с демо паролата." onClose={onClose}
      onSubmit={(values) => {
        const data = { ...values, isActive: user?.isActive ?? true, ownerId: values.role === 'owner' ? values.ownerId : undefined, residentId: values.role === 'resident' ? values.residentId : undefined }
        if (run((tx) => saveUser(tx, data, user?.id), 'Потребителят е записан').ok) onClose()
      }}>
      <FormInput name="name" label="Име" />
      <FormInput name="email" label="Имейл" type="email" />
      <FormInput name="phone" label="Телефон (по избор)" type="tel" />
      <FormSelect name="role" label="Роля" options={optionsOf(ROLE)} disabled={user?.id === me.id} hint={user?.id === me.id ? 'Не можете да смените собствената си роля.' : undefined} />
      {role === 'owner' && <FormSelect name="ownerId" label="Собственик" hint="Достъпът следва имотите на този собственик." options={owners.map((o) => ({ value: o.id, label: ownerName(o) }))} />}
      {role === 'resident' && <FormSelect name="residentId" label="Живущ" hint="Достъпът следва апартамента на този човек." options={residents.map((r) => ({ value: r.id, label: `${r.firstName} ${r.lastName}` }))} />}
      {!['owner', 'resident', 'system_admin'].includes(role) && <BuildingChecks />}
    </FormDialog>
  )
}

function BuildingChecks() {
  const { buildings } = useData()
  const { field, fieldState } = useController({ name: 'buildingIds' })
  const selected = field.value as string[]
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Сгради</legend>
      <div className="space-y-2">
        {buildings.map((b) => (
          <label key={b.id} className="flex items-center gap-2 text-sm">
            <Checkbox checked={selected.includes(b.id)} onCheckedChange={(checked) => field.onChange(checked ? [...selected, b.id] : selected.filter((id) => id !== b.id))} />
            {b.name}
          </label>
        ))}
      </div>
      {fieldState.error && <p className="mt-1.5 text-sm text-destructive" role="alert">{fieldState.error.message}</p>}
    </fieldset>
  )
}
