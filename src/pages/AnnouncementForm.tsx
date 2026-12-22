import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useNavigate } from 'react-router-dom'
import { Button, Input, Textarea, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Form, FormControl, FormField, FormItem, FormLabel, FormMessage, Card, CardContent, CardHeader, CardTitle, useToast } from '@/components/ui'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

const formSchema = z.object({
  buildingId: z.string().min(1, 'Изберете сграда'),
  title: z.string().min(5, 'Заглавието е твърде кратко'),
  content: z.string().min(10, 'Съдържанието е твърде кратко'),
  type: z.enum(['info', 'warning', 'urgent', 'meeting', 'payment', 'maintenance']),
})

export function AnnouncementForm() {
  const navigate = useNavigate()
  const { buildings, createAnnouncement } = useData()
  const { user } = useAuth()
  const { toast } = useToast()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      buildingId: '',
      title: '',
      content: '',
      type: 'info',
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createAnnouncement({
      ...values,
      authorId: user?.id || 'system',
      authorRole: 'system_admin',
      targetRoles: [],
      targetBuildingIds: [],
      targetApartmentIds: [],
      isPinned: false,
      publishAt: new Date().toISOString(),
      attachments: [],
      readBy: [],
    })
    toast({ title: 'Съобщението е публикувано' })
    navigate('/announcements')
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Ново съобщение</CardTitle>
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
                    onValueChange={field.onChange}
                    value={field.value}
                    options={buildings.map(b => ({ value: b.id, label: b.name }))}
                    placeholder="Изберете сграда"
                  >
                  </Select>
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
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Съдържание</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={6} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Тип</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    options={[
                      { value: 'info', label: 'Информация' },
                      { value: 'warning', label: 'Предупреждение' },
                      { value: 'urgent', label: 'Срочно' },
                      { value: 'meeting', label: 'Събрание' },
                      { value: 'payment', label: 'Плащане' },
                      { value: 'maintenance', label: 'Поддръжка' },
                    ]}
                    placeholder="Изберете тип"
                  >
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/announcements')}>Отмяна</Button>
              <Button type="submit">Публикувай</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
