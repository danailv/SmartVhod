import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import { z } from 'zod'
import { FormInput, FormSelect } from '../components/common/form'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useAuth } from '../contexts/AuthContext'
import { signUp } from '../lib/session'
import { email, newPassword, optionalPhone, text } from '../lib/validation'
import { WelcomeLayout } from './Login'

const schema = z.object({
  name: text('Въведете име и фамилия').max(200, 'Името е твърде дълго'),
  email,
  phone: optionalPhone,
  role: z.enum(['owner', 'resident'], { error: 'Изберете едно от двете' }),
  apartment: text('Въведете номера на апартамента').max(20, 'Въведете само номера'),
  password: newPassword,
  repeated: z.string(),
}).refine((v) => v.password === v.repeated, { path: ['repeated'], message: 'Паролите не съвпадат' })

export function SignUp() {
  const { session } = useAuth()
  const [error, setError] = useState<string>()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', phone: '', role: 'owner' as const, apartment: '', password: '', repeated: '' } })
  if (session.status === 'ready' || session.status === 'error') return <Navigate to="/" replace />
  const isSending = form.formState.isSubmitting || session.status === 'loading'

  return (
    <WelcomeLayout>
      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <h1 className="text-lg font-semibold">Регистрация</h1>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">Администраторът на сградата одобрява всеки нов профил.</p>
          <FormProvider {...form}>
            <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async ({ email: address, password, repeated: _repeated, ...details }) => setError(await signUp(address, password, details)))}>
              {error && (
                <p className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> {error}
                </p>
              )}
              <FormInput name="name" label="Име и фамилия" autoComplete="name" />
              <FormSelect name="role" label="Вие сте" options={[{ value: 'owner', label: 'Собственик' }, { value: 'resident', label: 'Живущ / наемател' }]} />
              <FormInput name="apartment" label="Апартамент №" />
              <FormInput name="phone" label="Телефон (по избор)" type="tel" autoComplete="tel" />
              <FormInput name="email" label="Имейл" type="email" autoComplete="username" />
              <FormInput name="password" label="Парола" type="password" autoComplete="new-password" hint="Поне 8 знака" />
              <FormInput name="repeated" label="Паролата още веднъж" type="password" autoComplete="new-password" />
              <Button type="submit" className="w-full" disabled={isSending}>{isSending ? 'Изпращане...' : 'Изпрати заявка'}</Button>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">Вече имате профил? <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">Влезте</Link></p>
    </WelcomeLayout>
  )
}
