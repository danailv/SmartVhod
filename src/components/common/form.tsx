import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FormProvider, useController, useFormState, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { Loader2 } from 'lucide-react'
import { Button } from '../ui/button'
import { Card, CardContent, CardFooter } from '../ui/card'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'
import { Input, type InputProps } from '../ui/input'
import { Select, type SelectOption } from '../ui/select'
import { Textarea } from '../ui/textarea'
import { PageHeader } from './page'

// These fields read the surrounding form, so a page only names the field.

export function FormInput({ name, ...props }: Omit<InputProps, 'name' | 'value' | 'onChange' | 'error'> & { name: string }) {
  const { field, fieldState } = useController({ name })
  return <Input {...props} {...field} value={field.value ?? ''} error={fieldState.error?.message} />
}

export function FormTextarea({ name, label, rows = 4, hint, placeholder }: { name: string; label: string; rows?: number; hint?: string; placeholder?: string }) {
  const { field, fieldState } = useController({ name })
  return <Textarea {...field} value={field.value ?? ''} label={label} rows={rows} hint={hint} placeholder={placeholder} error={fieldState.error?.message} />
}

export function FormSelect({ name, label, options, hint, placeholder = 'Изберете', disabled, onChange }: {
  name: string
  label: string
  options: SelectOption[]
  hint?: string
  placeholder?: string
  disabled?: boolean
  onChange?: (value: string) => void
}) {
  const { field, fieldState } = useController({ name })
  return (
    <Select
      label={label}
      options={options}
      placeholder={placeholder}
      hint={hint}
      disabled={disabled}
      value={field.value ?? ''}
      onValueChange={(value) => {
        field.onChange(value)
        onChange?.(value)
      }}
      error={fieldState.error?.message}
    />
  )
}

export function FormCheckbox({ name, label }: { name: string; label: string }) {
  const { field } = useController({ name })
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <Checkbox checked={!!field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
      {label}
    </label>
  )
}

/** Off while saving, so a second click cannot save twice */
function SubmitButton({ label }: { label: string }) {
  const { isSubmitting } = useFormState()
  return <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting && <Loader2 className="animate-spin" />}{label}</Button>
}

export const FormGrid = ({ children }: { children: ReactNode }) => <div className="grid items-start gap-4 sm:grid-cols-2">{children}</div>

/** A page with one form: title, fields, cancel and save */
export function FormPage<Input extends FieldValues, Output>({ form, onSubmit, title, description, back, submitLabel = 'Запази', children }: {
  form: UseFormReturn<Input, unknown, Output>
  onSubmit: (values: Output) => void | Promise<void>
  title: string
  description?: string
  /** Left out when there is nowhere to go back to */
  back?: string
  submitLabel?: string
  children: ReactNode
}) {
  return (
    <FormProvider {...form}>
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title={title} description={description} back={back} />
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <Card>
            <CardContent className="space-y-6 pt-4 sm:pt-6">{children}</CardContent>
            <CardFooter className="justify-end gap-2 border-t pt-4 sm:pt-4">
              {back && <Button type="button" variant="outline" asChild><Link to={back}>Отказ</Link></Button>}
              <SubmitButton label={submitLabel} />
            </CardFooter>
          </Card>
        </form>
      </div>
    </FormProvider>
  )
}

/** The same in a dialog. Render it only while it is open, so it starts with fresh values. */
export function FormDialog<Input extends FieldValues, Output>({ form, onSubmit, title, description, onClose, submitLabel = 'Запази', children }: {
  form: UseFormReturn<Input, unknown, Output>
  onSubmit: (values: Output) => void | Promise<void>
  title: string
  description?: string
  onClose: () => void
  submitLabel?: string
  children: ReactNode
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={description ? undefined : ''}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
            {children}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>Отказ</Button>
              <SubmitButton label={submitLabel} />
            </div>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
