import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useData } from '@/contexts/DataContext'
import { useToast } from '@/components/ui/use-toast'
import { useEffect } from 'react'

const formSchema = z.object({
  code: z.string().min(2, 'Кодът е задължителен'),
  name: z.string().min(3, 'Името е задължително'),
  description: z.string().optional(),
  category: z.enum(['monthly', 'extraordinary', 'repair_fund', 'target_fund', 'penalty', 'other']),
  defaultCalculationMethod: z.enum(['fixed', 'per_person', 'ideal_parts', 'area', 'hybrid']),
  isActive: z.boolean(),
})

export function FeeForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { feeTypes, createFeeType, updateFeeType } = useData()
  const { toast } = useToast()

  const isEdit = !!id
  const feeType = id ? feeTypes.find(f => f.id === id) : null

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: '',
      name: '',
      description: '',
      category: 'monthly',
      defaultCalculationMethod: 'ideal_parts',
      isActive: true,
    } as const,
  })

  useEffect(() => {
    if (feeType) {
      form.reset({
        code: feeType.code,
        name: feeType.name,
        description: feeType.description,
        category: feeType.category,
        defaultCalculationMethod: feeType.defaultCalculationMethod,
        isActive: feeType.isActive,
      })
    }
  }, [feeType, form])

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (isEdit && id) {
      updateFeeType(id, values)
      toast({ title: 'Таксата е актуализирана' })
    } else {
      createFeeType({ ...values, isSystem: false })
      toast({ title: 'Таксата е създадена' })
    }
    navigate('/fees')
  }

  const categoryOptions = [
    { value: 'monthly', label: 'Месечна' },
    { value: 'extraordinary', label: 'Вънредна' },
    { value: 'repair_fund', label: 'Ремонтен фонд' },
    { value: 'target_fund', label: 'Целеви фонд' },
    { value: 'penalty', label: 'Лихва' },
    { value: 'other', label: 'Друго' },
  ]

  const calculationMethodOptions = [
    { value: 'fixed', label: 'Фиксирана сума' },
    { value: 'per_person', label: 'На човек' },
    { value: 'ideal_parts', label: 'Идеални части' },
    { value: 'area', label: 'Площ' },
    { value: 'hybrid', label: 'Хибриден' },
  ]

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>{isEdit ? 'Редактиране на такса' : 'Нов тип такса'}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Код</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Име</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Категория</FormLabel>
                  <Select
                    options={categoryOptions}
                    placeholder="Изберете категория"
                    onValueChange={field.onChange}
                    value={field.value}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="defaultCalculationMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Метод по подразбиране</FormLabel>
                  <Select
                    options={calculationMethodOptions}
                    placeholder="Изберете метод"
                    onValueChange={field.onChange}
                    value={field.value}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Описание</FormLabel>
                  <FormControl>
                    <Textarea {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/fees')}>Отмяна</Button>
              <Button type="submit">Запази</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
