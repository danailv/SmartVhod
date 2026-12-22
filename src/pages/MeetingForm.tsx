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
  title: z.string().min(5, 'Заглавието е твърде кратко'),
  description: z.string().min(10, 'Описанието е твърде кратко'),
  scheduledAt: z.string().min(1, 'Изберете дата и час'),
  location: z.string().min(5, 'Въведете местоположение'),
  meetingType: z.enum(['ordinary', 'extraordinary']),
})

export function MeetingForm() {
  const navigate = useNavigate()
  const { buildings, createMeeting } = useData()
  const { user } = useAuth()
  const { toast } = useToast()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      buildingId: '',
      title: '',
      description: '',
      scheduledAt: '',
      location: '',
      meetingType: 'ordinary',
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createMeeting({
      ...values,
      status: 'published',
      quorumRule: { type: 'simple_majority', requireOwnerPresence: true, countProxies: true },
      agendaItems: [],
      attendance: [],
      proxies: [],
      decisions: [],
      createdBy: user?.id || 'system',
    })
    toast({ title: 'Събранието е насрочено' })
    navigate('/meetings')
  }

  const buildingOptions = buildings.map(b => ({ value: b.id, label: b.name }))
  const meetingTypeOptions = [
    { value: 'ordinary', label: 'Редовно' },
    { value: 'extraordinary', label: 'Вънредно' },
  ]

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Насрочване на събрание</CardTitle>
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
                  <FormLabel>Описание / Дневен ред</FormLabel>
                  <FormControl>
                    <Textarea {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="scheduledAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Дата и час</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="meetingType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Тип събрание</FormLabel>
                    <Select
                      options={meetingTypeOptions}
                      placeholder="Изберете тип"
                      onValueChange={field.onChange}
                      value={field.value}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Местоположение</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/meetings')}>Отмяна</Button>
              <Button type="submit">Публикувай</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
