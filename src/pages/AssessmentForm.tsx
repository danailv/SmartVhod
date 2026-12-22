import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useData } from '@/contexts/DataContext'
import { useToast } from '@/components/ui/use-toast'

const formSchema = z.object({
  buildingId: z.string().min(1, 'Изберете сграда'),
  feeTypeId: z.string().min(1, 'Изберете тип такса'),
  period: z.string().min(7, 'Въведете период (ГГГГ-ММ)'),
})

export function AssessmentForm() {
  const navigate = useNavigate()
  const { buildings, feeTypes, createAssessment, createAssessmentItem, apartments, feeRules, updateAssessment } = useData()
  const { toast } = useToast()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      buildingId: '',
      feeTypeId: '',
      period: new Date().toISOString().slice(0, 7),
    },
  })

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    const buildingId = values.buildingId
    const feeTypeId = values.feeTypeId
    const periodValue = values.period
    const bldApartments = apartments.filter(a => a.buildingId === buildingId)
    const rule = feeRules.find(r => r.buildingId === buildingId && r.feeTypeId === feeTypeId)

    if (!rule) {
      toast({ title: 'Грешка', description: 'Няма активно правило за тази такса в сградата', variant: 'destructive' })
      return
    }

    const periodParts = periodValue.split('-')
    const year = parseInt(periodParts[0] || '0', 10)
    const month = parseInt(periodParts[1] || '0', 10)
    const periodEnd = new Date(year, month, 0).toISOString().split('T')[0] || ''

    const assessment = await createAssessment({
      buildingId: buildingId,
      feeTypeId: feeTypeId,
      feeRuleId: rule.id,
      period: periodValue,
      periodStart: `${periodValue}-01`,
      periodEnd,
      status: 'published',
      totalAmount: 0,
      amount: 0,
      balance: 0,
      paidAmount: 0,
      items: [],
      generatedAt: new Date().toISOString(),
    })

    let totalAmount = 0
    for (const apt of bldApartments) {
      const amount = rule.calculationMethod === 'fixed'
        ? (rule.fixedAmount || 0)
        : Math.round((rule.amountPerIdealPart || 0) * (apt.idealParts || 0) / 1000000)

      await createAssessmentItem({
        assessmentId: assessment.id,
        apartmentId: apt.id,
        ownerId: (apt.ownerIds && apt.ownerIds[0]) || 'unknown',
        amount,
        paidAmount: 0,
        balance: amount,
        calculationDetails: {
          method: rule.calculationMethod as any,
          baseValue: rule.fixedAmount || rule.amountPerIdealPart || 0,
          rate: 1,
          idealParts: apt.idealParts || 0,
        },
      })
      totalAmount += amount
    }

    await updateAssessment(assessment.id, {
      totalAmount,
      amount: totalAmount,
      balance: totalAmount
    })

    toast({ title: 'Начисленията са генерирани' })
    navigate('/assessments')
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Генериране на начисления</CardTitle>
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
              name="feeTypeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Тип такса</FormLabel>
                  <Select
                    options={feeTypes.map(ft => ({ value: ft.id, label: ft.name }))}
                    placeholder="Изберете такса"
                    onValueChange={field.onChange}
                    value={field.value}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="period"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Период</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="ГГГГ-ММ" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" type="button" onClick={() => navigate('/assessments')}>Отмяна</Button>
              <Button type="submit">Генерирай</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
