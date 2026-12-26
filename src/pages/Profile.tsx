import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormInput } from '../components/common/form'
import { InstallCard } from '../components/common/install'
import { PasswordForm } from '../components/common/password-form'
import { DetailList, PageHeader } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Switch } from '../components/ui/switch'
import { useAuth, useData, useSendsEmails, useUser } from '../contexts/AuthContext'
import { ROLE } from '../lib/labels'
import { run } from '../lib/run'
import { useTheme } from '../lib/theme'
import { optionalPhone, text } from '../lib/validation'

const schema = z.object({ name: text('Въведете име'), phone: optionalPhone })

export function Profile() {
  const { user, role } = useUser()
  const { session } = useAuth()
  const { buildings } = useData()
  const { dark, setDark } = useTheme()
  const sendsEmails = useSendsEmails()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: user.name, phone: user.phone ?? '' } })
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Профил" />
      <Card>
        <CardHeader><CardTitle>Лични данни</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <DetailList items={[['Имейл', user.email], ['Роля', ROLE[role]], ['Сграда', buildings.map((b) => b.name).join(', ')]]} />
          <FormProvider {...form}>
            <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (values) => { await run('saveProfile', [values], 'Профилът е записан') })}>
              <FormInput name="name" label="Име" autoComplete="name" />
              <FormInput name="phone" label="Телефон (по избор)" type="tel" autoComplete="tel" />
              <Button type="submit">Запази</Button>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Парола</CardTitle></CardHeader>
        <CardContent>{session.status === 'ready' && !session.login.hasPassword ? <p className="text-sm text-muted-foreground">Влизате с Google и не ви трябва парола за SmartVhod.</p> : <PasswordForm />}</CardContent>
      </Card>
      {sendsEmails && (
        <Card>
          <CardHeader><CardTitle>Известия</CardTitle></CardHeader>
          <CardContent><label className="flex items-center justify-between gap-4 text-sm font-medium">
            <span>Имейли от сградата<span className="block font-normal text-muted-foreground">{user.role === 'owner' ? 'За нови такси, обявления и покани за събрания.' : 'За нови обявления и покани за събрания.'}</span></span>
            <Switch checked={!user.noEmails} onCheckedChange={(isOn) => void run('setEmails', [isOn], isOn ? 'Ще получавате имейли' : 'Имейлите са спрени')} />
          </label></CardContent>
        </Card>
      )}
      <InstallCard />
      <Card>
        <CardHeader><CardTitle>Изглед</CardTitle></CardHeader>
        <CardContent><label className="flex items-center justify-between gap-4 text-sm font-medium">Тъмна тема<Switch checked={dark} onCheckedChange={setDark} /></label></CardContent>
      </Card>
    </div>
  )
}
