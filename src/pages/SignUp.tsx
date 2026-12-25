import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, Navigate } from 'react-router-dom'
import { z } from 'zod'
import { FormInput, FormSelect } from '../components/common/form'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useAuth } from '../contexts/AuthContext'
import { request, signUp } from '../lib/session'
import { email, newPassword, optionalPhone, text } from '../lib/validation'
import { FormError, GoogleSignIn, SignOut, WelcomeLayout } from './Login'

const details = {
  name: text('Въведете име и фамилия').max(200, 'Името е твърде дълго'),
  phone: optionalPhone,
  role: z.enum(['owner', 'resident'], { error: 'Изберете едно от двете' }),
  apartment: text('Въведете номера на апартамента').max(20, 'Въведете само номера'),
}
const schema = z.object({ ...details, email, password: newPassword, repeated: z.string() })
  .refine((v) => v.password === v.repeated, { path: ['repeated'], message: 'Паролите не съвпадат' })
const empty = { name: '', phone: '', role: 'owner' as const, apartment: '' }

const Details = () => (
  <>
    <FormInput name="name" label="Име и фамилия" autoComplete="name" />
    <FormSelect name="role" label="Вие сте" options={[{ value: 'owner', label: 'Собственик' }, { value: 'resident', label: 'Живущ / наемател' }]} />
    <FormInput name="apartment" label="Апартамент №" />
    <FormInput name="phone" label="Телефон (по избор)" type="tel" autoComplete="tel" />
  </>
)

export function SignUp() {
  const { session } = useAuth()
  const [error, setError] = useState<string>()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { ...empty, email: '', password: '', repeated: '' } })
  if (session.status !== 'signedOut' && session.status !== 'loading') return <Navigate to="/" replace />
  const isSending = form.formState.isSubmitting || session.status === 'loading'

  return (
    <WelcomeLayout>
      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <h1 className="text-lg font-semibold">Регистрация</h1>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">Администраторът на сградата одобрява всеки нов профил.</p>
          <GoogleSignIn onError={setError} />
          <FormProvider {...form}>
            <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async ({ email: address, password, repeated: _repeated, ...person }) => setError(await signUp(address, password, person)))}>
              <FormError>{error}</FormError>
              <Details />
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

/** Google knows the name and the email. The rest is asked once. */
export function FinishSignUp() {
  const { session } = useAuth()
  const [error, setError] = useState<string>()
  const newcomer = session.status === 'newcomer' ? session : { name: '', email: '' }
  const form = useForm({ resolver: zodResolver(z.object(details)), defaultValues: { ...empty, name: newcomer.name } })
  return (
    <WelcomeLayout>
      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <h1 className="text-lg font-semibold">Още малко за вас</h1>
          <p className="mb-4 mt-1 break-words text-sm text-muted-foreground">Влезли сте като {newcomer.email}. Администраторът на сградата одобрява всеки нов профил.</p>
          <FormProvider {...form}>
            <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (data) => {
              setError(undefined)
              await request({ action: 'requestAccess', data }).catch((problem: Error) => setError(problem.message))
            })}>
              <FormError>{error}</FormError>
              <Details />
              <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? 'Изпращане...' : 'Изпрати заявка'}</Button>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
      <div className="text-center"><SignOut /></div>
    </WelcomeLayout>
  )
}
