import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, Pencil, Plus } from 'lucide-react'
import { z } from 'zod'
import { useConfirm } from '../components/common/confirm'
import { FilterSelect } from '../components/common/filters'
import { FormDialog, FormInput, FormSelect } from '../components/common/form'
import { EmptyState, PageHeader, SearchInput, Toolbar } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { ROLE, optionsOf } from '../lib/labels'
import { attempt, run } from '../lib/run'
import { request } from '../lib/session'
import { currentOwnerships, ownerName } from '../lib/selectors'
import { formatDate, matches } from '../lib/utils'
import { email, newPassword, optionalChoice, optionalPhone, text } from '../lib/validation'
import type { User } from '../types/entities'

export function Users() {
  const data = useData()
  const { user: me } = useUser()
  const confirm = useConfirm()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [editing, setEditing] = useState<User | 'new'>()
  const [resetting, setResetting] = useState<User>()
  const linkedPerson = (u: User) => {
    const resident = data.residents.find((r) => r.id === u.residentId)
    if (u.role === 'owner') return ownerName(data.owners.find((o) => o.id === u.ownerId))
    return u.role === 'resident' && resident ? `${resident.firstName} ${resident.lastName}` : '—'
  }
  const waiting = data.users.filter((u) => u.request)
  const rows = data.users.filter((u) => !u.request && matches(query, u.name, u.email) && (!role || u.role === role))

  const reject = async (u: User) => {
    if (await confirm({ title: `Отказване на ${u.name}?`, description: 'Заявката и профилът се изтриват. Човекът може да се регистрира отново.', confirmLabel: 'Откажи', destructive: true }) !== undefined) {
      await attempt(() => request({ action: 'rejectUser', id: u.id }), 'Заявката е отказана')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Потребители" actions={<Button onClick={() => setEditing('new')}><Plus /> Нов потребител</Button>} />
      {waiting.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Чакат одобрение ({waiting.length})</CardTitle>
            <p className="text-sm text-muted-foreground">Уверете се, че заявката е от самия човек, преди да я одобрите.</p>
          </CardHeader>
          <CardContent><ul className="divide-y text-sm">
            {waiting.map((u) => (
              <li key={u.id} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <span className="font-medium">{u.name}</span>, {ROLE[u.role].toLowerCase()}, ап. {u.request?.apartment}
                  <span className="block break-words text-xs text-muted-foreground">{[u.email, u.phone, formatDate(u.createdAt)].filter(Boolean).join(', ')}</span>
                  <span className="block text-xs text-muted-foreground">{u.request?.emailConfirmed ? 'Имейлът е потвърден от Google.' : 'Имейлът не е проверен.'}</span>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" onClick={() => setEditing(u)} aria-label={`Одобри ${u.name}`}>Одобри</Button>
                  <Button size="sm" variant="outline" onClick={() => void reject(u)} aria-label={`Откажи ${u.name}`}>Откажи</Button>
                </div>
              </li>
            ))}
          </ul></CardContent>
        </Card>
      )}
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Име или имейл" />
        <FilterSelect label="Роля" all="Всички роли" options={optionsOf(ROLE)} value={role} onChange={setRole} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма потребители, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Име</TableHead><TableHead>Роля</TableHead><TableHead>Свързан с</TableHead><TableHead>Статус</TableHead><TableHead><span className="sr-only">Действия</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell><span className="font-medium">{u.name}</span><span className="block text-xs text-muted-foreground">{u.email}</span></TableCell>
                  <TableCell>{ROLE[u.role]}</TableCell>
                  <TableCell>{linkedPerson(u)}</TableCell>
                  <TableCell><Badge variant={!u.isActive ? 'secondary' : u.mustChangePassword ? 'warning' : 'success'}>{!u.isActive ? 'Деактивиран' : u.mustChangePassword ? 'С временна парола' : 'Активен'}</Badge></TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    {u.id !== me.id && <Button variant="ghost" size="sm" onClick={() => run('setUserActive', [u.id, !u.isActive], u.isActive ? 'Потребителят е деактивиран' : 'Потребителят е активиран')}>{u.isActive ? 'Деактивирай' : 'Активирай'}</Button>}
                    {u.id !== me.id && <Button variant="ghost" size="icon" onClick={() => setResetting(u)} aria-label={`Нова парола за ${u.name}`}><KeyRound /></Button>}
                    <Button variant="ghost" size="icon" onClick={() => setEditing(u)} aria-label={`Редакция на ${u.name}`}><Pencil /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {editing && <UserDialog user={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {resetting && <ResetDialog user={resetting} onClose={() => setResetting(undefined)} />}
    </div>
  )
}

const schema = z.object({
  name: text('Въведете име'),
  email,
  phone: optionalPhone,
  role: z.enum(['system_admin', 'property_manager', 'cashier', 'board_member', 'owner', 'resident', 'auditor']),
  ownerId: optionalChoice,
  residentId: optionalChoice,
  isNew: z.boolean(),
  password: z.string(),
}).superRefine((v, context) => {
  if (v.isNew && !newPassword.safeParse(v.password).success) context.addIssue({ code: 'custom', path: ['password'], message: 'Между 8 и 72 знака' })
  if (v.role === 'owner' && !v.ownerId) context.addIssue({ code: 'custom', path: ['ownerId'], message: 'Изберете собственик' })
  if (v.role === 'resident' && !v.residentId) context.addIssue({ code: 'custom', path: ['residentId'], message: 'Изберете живущ' })
})

function UserDialog({ user, onClose }: { user?: User; onClose: () => void }) {
  const data = useData()
  const { owners, residents } = data
  const isRequest = !!user?.request
  // Suggest the people of the apartment that the request names
  const apartment = data.apartments.find((a) => a.number.toLowerCase() === user?.request?.apartment.toLowerCase())
  const inApartment = apartment && { owners: currentOwnerships(data, apartment.id).map((o) => o.ownerId), residents: residents.filter((r) => r.apartmentId === apartment.id && !r.moveOutDate).map((r) => r.id) }
  const only = (ids?: string[]) => (ids?.length === 1 ? ids[0]! : '')
  const { user: me } = useUser()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', role: user?.role ?? 'owner', ownerId: user?.ownerId ?? only(inApartment?.owners), residentId: user?.residentId ?? only(inApartment?.residents), isNew: !user, password: user ? '' : temporaryPassword() },
  })
  const role = useWatch({ control: form.control, name: 'role' })
  return (
    <FormDialog form={form} title={isRequest ? 'Одобряване на заявка' : user ? 'Редакция на потребител' : 'Нов потребител'} submitLabel={isRequest ? 'Одобри' : undefined} description={isRequest ? `Заявен достъп: ${ROLE[user.role].toLowerCase()}, ап. ${user.request?.apartment}. Проверете с кого го свързвате, защото ще види неговите данни.` : user ? undefined : 'Предайте на човека имейла и временната парола. При първото влизане ще избере своя.'} onClose={onClose}
      onSubmit={async (values) => {
        const { password, isNew: _isNew, ...rest } = values
        const data = { ...rest, ownerId: values.role === 'owner' ? values.ownerId : undefined, residentId: values.role === 'resident' ? values.residentId : undefined }
        const save = () => request(isRequest ? { action: 'approveUser', id: user.id, data } : user ? { action: 'updateUser', id: user.id, data } : { action: 'createUser', data, password })
        if ((await attempt(save, isRequest ? 'Потребителят е одобрен' : user ? 'Потребителят е записан' : 'Потребителят е добавен')).ok) onClose()
      }}>
      <FormInput name="name" label="Име" />
      <FormInput name="email" label="Имейл" type="email" disabled={isRequest} />
      <FormInput name="phone" label="Телефон (по избор)" type="tel" />
      <FormSelect name="role" label="Роля" options={optionsOf(ROLE)} disabled={user?.id === me.id} hint={user?.id === me.id ? 'Не можете да смените собствената си роля.' : undefined} />
      {!user && <FormInput name="password" label="Временна парола" autoComplete="off" />}
      {role === 'owner' && <FormSelect name="ownerId" label="Собственик" hint="Достъпът следва имотите на този собственик. Ако липсва в списъка, първо го добавете в „Собственици“." options={owners.map((o) => ({ value: o.id, label: ownerName(o) }))} />}
      {role === 'resident' && <FormSelect name="residentId" label="Живущ" hint="Достъпът следва апартамента на този човек. Ако липсва в списъка, първо го добавете в „Живущи“." options={residents.map((r) => ({ value: r.id, label: `${r.firstName} ${r.lastName}` }))} />}
    </FormDialog>
  )
}

const resetSchema = z.object({ password: newPassword })

function ResetDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const form = useForm({ resolver: zodResolver(resetSchema), defaultValues: { password: temporaryPassword() } })
  return (
    <FormDialog form={form} title={`Нова парола за ${user.name}`} description="Сегашната парола спира да важи. Предайте временната на човека, а той ще избере своя при влизане." submitLabel="Смени паролата" onClose={onClose}
      onSubmit={async ({ password }) => { if ((await attempt(() => request({ action: 'resetPassword', id: user.id, password }), 'Паролата е сменена')).ok) onClose() }}>
      <FormInput name="password" label="Временна парола" autoComplete="off" />
    </FormDialog>
  )
}

/** Easy to read aloud: no letters and digits that look alike */
function temporaryPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'
  const random = crypto.getRandomValues(new Uint32Array(12))
  return [...random].map((n, i) => (i && i % 4 === 0 ? '-' : '') + letters[n % letters.length]).join('')
}
