import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { attempt } from '../../lib/run'
import { changePassword } from '../../lib/session'
import { newPassword } from '../../lib/validation'
import { Button } from '../ui/button'
import { FormInput } from './form'

const schema = (askCurrent: boolean) => z.object({ current: z.string().min(askCurrent ? 1 : 0, 'Въведете сегашната парола'), password: newPassword, repeated: z.string() })
  .refine((v) => v.password === v.repeated, { path: ['repeated'], message: 'Паролите не съвпадат' })

export function PasswordForm({ currentLabel = 'Сегашна парола', askCurrent = true }: { currentLabel?: string; askCurrent?: boolean }) {
  const form = useForm({ resolver: zodResolver(schema(askCurrent)), defaultValues: { current: '', password: '', repeated: '' } })
  return (
    <FormProvider {...form}>
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async ({ current, password }) => {
        if ((await attempt(() => changePassword(askCurrent ? current : undefined, password), 'Паролата е сменена')).ok) form.reset()
      })}>
        {askCurrent && <FormInput name="current" label={currentLabel} type="password" autoComplete="current-password" />}
        <FormInput name="password" label="Нова парола" type="password" autoComplete="new-password" hint="Поне 8 знака" />
        <FormInput name="repeated" label="Новата парола още веднъж" type="password" autoComplete="new-password" />
        <Button type="submit" disabled={form.formState.isSubmitting}>Смени паролата</Button>
      </form>
    </FormProvider>
  )
}
