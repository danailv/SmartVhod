import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useData } from '@/contexts/DataContext'
import { CheckCircle2 } from 'lucide-react'

export function MyPayments() {
  const { user } = useAuth()
  const { payments, residents, apartments } = useData()

  const resident = residents.find(r => r.email === user?.email)
  const apartment = resident ? apartments.find(a => a.id === resident.apartmentId) : apartments[0]
  const myPayments = apartment ? payments.filter(p => p.apartmentId === apartment.id) : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">История на плащанията</h1>
        <p className="text-muted-foreground">История на всички ваши извършени плащания към етажната собственост.</p>
      </div>

      <div className="grid gap-4">
        {myPayments.length > 0 ? (
          myPayments.map(payment => (
            <Card key={payment.id}>
              <CardHeader className="py-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-50 rounded-full text-green-600">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Сума: {(payment.amount / 100).toFixed(2)} лв.</CardTitle>
                      <div className="text-xs text-muted-foreground mt-1">
                        Дата: {payment.paymentDate} | Начин: {payment.paymentMethod === 'bank_transfer' ? 'Банков превод' : 'В брой'}
                      </div>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    Успешно
                  </Badge>
                </div>
              </CardHeader>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Няма намерени плащания.
          </div>
        )}
      </div>
    </div>
  )
}
