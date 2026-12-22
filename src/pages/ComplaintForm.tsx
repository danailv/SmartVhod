import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useData } from '@/contexts/DataContext'
import { useToast } from '@/components/ui/use-toast'
import { useAuth } from '@/contexts/AuthContext'

const formSchema = z.object({
  buildingId: z.string().min(1, 'Изберете сграда'),
  apartmentId: z.string().optional(),
  title: z.string().min(5, 'Заглавието е твърде кратко'),
  description: z.string().min(10, 'Описанието е твърде кратко'),
  category: z.enum(['noise', 'cleanliness', 'maintenance', 'safety', 'parking', 'other']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
})

export function ComplaintForm() {
  const navigate = useNavigate()
  const { buildings, createComplaint, apartments } = useData()
  const { user } = useAuth()
  const { toast } = useToast()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      buildingId: '',
      apartmentId: '',
      title: '',
      description: '',
      category: 'other',
      priority: 'medium',
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createComplaint({
      ...values,
      reporterId: user?.id || 'anonymous',
      reporterType: 'resident',
      status: 'open',
      attachments: [],
    })
    toast({ title: 'Сигналът е изпратен' })
    navigate('/complaints')
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Подаване на сигнал</CardTitle>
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
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Заглавие</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Описание на проблема</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={6} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Категория</FormLabel>
                    <Select
                      options={[
                        { value: 'noise', label: 'Шум' },
                        { value: 'cleanliness', label: 'Хигиена' },
                        { value: 'maintenance', label: 'Поддръжка' },
                        { value: 'safety', label: 'Сигурност' },
                        { value: 'parking', label: 'Паркинг' },
                        { value: 'other', label: 'Друго' },
                      ]}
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
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Приоритет</FormLabel>
                    <Select
                      options={[
                        { value: 'low', label: 'Нисък' },
                        { value: 'medium', label: 'Среден' },
                        { value: 'high', label: 'Висок' },
                        { value: 'urgent', label: 'Спешен' },
                      ]}
                      placeholder="Изберете приоритет"
                      onValueChange={field.onChange}
                      value={field.value}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/complaints')}>Отмяна</Button>
              <Button type="submit">Изпрати</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
