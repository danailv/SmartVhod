import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { attempt } from '../../lib/run'
import { changePassword } from '../../lib/session'
import { newPassword } from '../../lib/validation'
import { Button } from '../ui/button'
import { FormInput } from './form'

const schema = z.object({ current: z.string().min(1, 'Въведете сегашната парола'), password: newPassword, repeated: z.string() })
  .refine((v) => v.password === v.repeated, { path: ['repeated'], message: 'Паролите не съвпадат' })

export function PasswordForm({ currentLabel = 'Сегашна парола' }: { currentLabel?: string }) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { current: '', password: '', repeated: '' } })
  return (
    <FormProvider {...form}>
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async ({ current, password }) => {
        if ((await attempt(() => changePassword(current, password), 'Паролата е сменена')).ok) form.reset()
      })}>
        <FormInput name="current" label={currentLabel} type="password" autoComplete="current-password" />
        <FormInput name="password" label="Нова парола" type="password" autoComplete="new-password" hint="Поне 8 знака" />
        <FormInput name="repeated" label="Новата парола още веднъж" type="password" autoComplete="new-password" />
        <Button type="submit" disabled={form.formState.isSubmitting}>Смени паролата</Button>
      </form>
    </FormProvider>
  )
}
