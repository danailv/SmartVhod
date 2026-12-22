import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useData } from '@/contexts/DataContext'
import { useToast } from '@/components/ui/use-toast'

const formSchema = z.object({
  buildingId: z.string().min(1, 'Изберете сграда'),
  supplierId: z.string().optional(),
  cashAccountId: z.string().min(1, 'Изберете сметка'),
  amount: z.number().positive('Сумата трябва да е положителна'),
  vatAmount: z.number().nonnegative('Невалидна стойност'),
  totalAmount: z.number().positive('Невалидна сума'),
  date: z.string().min(1, 'Дата'),
  category: z.enum(['maintenance', 'repair', 'utility', 'insurance', 'management', 'legal', 'other']),
  description: z.string().min(1),
})

export function ExpenseForm() {
  const navigate = useNavigate()
  const { buildings, suppliers, cashAccounts, createExpense } = useData()
  const { toast } = useToast()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      buildingId: '',
      supplierId: '',
      cashAccountId: '',
      amount: 0,
      vatAmount: 0,
      totalAmount: 0,
      date: new Date().toISOString().split('T')[0],
      category: 'utility',
      description: '',
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createExpense({
      ...values,
      status: 'paid',
      invoiceNumber: `INV-${Date.now()}`,
      invoiceDate: values.date,
      attachments: [],
    })
    toast({ title: 'Фактурата е създадена' })
    navigate('/expenses')
  }

  const categoryOptions = [
    { value: 'maintenance', label: 'Поддръжка' },
    { value: 'repair', label: 'Ремонт' },
    { value: 'utility', label: 'Комунални услуги' },
    { value: 'insurance', label: 'Застраховка' },
    { value: 'management', label: 'Управление' },
    { value: 'legal', label: 'Правни услуги' },
    { value: 'other', label: 'Друго' },
  ]

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Нова фактура/разход</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="buildingId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Сграда</FormLabel>
                  <Select
                    options={buildings.map(b => ({ value: b.id, label: b.name }))}
                    placeholder="Изберете сграда"
                    onValueChange={field.onChange}
                    value={field.value}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="supplierId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Доставчик</FormLabel>
                  <Select
                    options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                    placeholder="Изберете доставчик"
                    onValueChange={field.onChange}
                    value={field.value}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="cashAccountId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Сметка</FormLabel>
                  <Select
                    options={cashAccounts.map(c => ({ value: c.id, label: c.name }))}
                    placeholder="Изберете сметка"
                    onValueChange={field.onChange}
                    value={field.value}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Сума без ДДС</FormLabel>
                  <Input type="number" {...field} />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="vatAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ДДС сума</FormLabel>
                  <Input type="number" {...field} />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="totalAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Обща сума</FormLabel>
                  <Input type="number" {...field} />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Дата</FormLabel>
                  <Input type="date" {...field} />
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
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Описание</FormLabel>
                  <Input {...field} />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/expenses')}>Отмяна</Button>
              <Button type="submit">Запази</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
