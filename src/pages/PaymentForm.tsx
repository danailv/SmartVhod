import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useData } from '@/contexts/DataContext'
import { useToast } from '@/components/ui/use-toast'
import { useAuth } from '@/contexts/AuthContext'

const formSchema = z.object({
  buildingId: z.string().min(1, 'Изберете сграда'),
  apartmentId: z.string().min(1, 'Изберете апартамент'),
  ownerId: z.string().min(1, 'Изберете собственик'),
  amount: z.number().positive('Сумата трябва да е положителна'),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'card', 'online', 'other']),
  reference: z.string().min(1, 'Въведете референция'),
})

export function PaymentForm() {
  const navigate = useNavigate()
  const { buildings, apartments, owners, cashAccounts, createPayment, createTransaction } = useData()
  const { user } = useAuth()
  const { toast } = useToast()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      buildingId: '',
      apartmentId: '',
      ownerId: '',
      amount: 0,
      paymentMethod: 'cash',
      reference: '',
    },
  })

  const buildingId = form.watch('buildingId')
  const bldApartments = apartments.filter(a => a.buildingId === buildingId)

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      const account = cashAccounts.find(ca => ca.buildingId === values.buildingId &&
        (values.paymentMethod === 'cash' ? ca.type === 'cash' : ca.type === 'bank'))

      if (!account) {
        toast({ title: 'Грешка', description: 'Няма активна сметка за този метод на плащане', variant: 'destructive' })
        return
      }

      const paymentDate = new Date().toISOString().split('T')[0] || ''

      const payment = await createPayment({
        buildingId: values.buildingId,
        apartmentId: values.apartmentId,
        ownerId: values.ownerId,
        amount: values.amount * 100, // stored in cents
        paymentDate,
        paymentMethod: values.paymentMethod,
        reference: values.reference,
        status: 'completed',
        allocations: [],
        cashAccountId: account.id,
        receivedBy: user?.id || 'system',
      })

      await createTransaction({
        cashAccountId: account.id,
        buildingId: values.buildingId,
        type: 'income',
        amount: values.amount * 100,
        date: paymentDate,
        description: `Плащане от ${values.ownerId}`,
        category: 'fee_payment',
        paymentId: payment.id,
      })

      toast({ title: 'Плащането е записано' })
      navigate('/payments')
    } catch (error) {
      toast({ title: 'Грешка', description: error instanceof Error ? error.message : 'Неуспешно записване', variant: 'destructive' })
    }
  }

  const buildingOptions = buildings.map(b => ({ value: b.id, label: b.name }))
  const paymentMethodOptions = [
    { value: 'cash', label: 'Каса' },
    { value: 'bank_transfer', label: 'Банков превод' },
    { value: 'card', label: 'Карта' },
    { value: 'online', label: 'Онлайн' },
    { value: 'other', label: 'Друго' },
  ]

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Ново плащане</CardTitle>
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
                    options={buildingOptions}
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
              name="apartmentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Апартамент</FormLabel>
                  <Select
                    options={bldApartments.map(a => ({ value: a.id, label: a.number }))}
                    placeholder="Изберете апартамент"
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={!buildingId}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="ownerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Собственик</FormLabel>
                  <Select
                    options={owners.map(o => ({ value: o.id, label: `${o.firstName} ${o.lastName}` }))}
                    placeholder="Изберете собственик"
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
                  <FormLabel>Сума (лв.)</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Метод</FormLabel>
                  <Select
                    options={paymentMethodOptions}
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
              name="reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Референция</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/payments')}>Отмяна</Button>
              <Button type="submit">Запази</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}