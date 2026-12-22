import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useData } from '@/contexts/DataContext'
import { CheckCircle2, Clock } from 'lucide-react'

export function MyFees() {
  const { user } = useAuth()
  const { assessmentItems, residents, apartments } = useData()

  const resident = residents.find(r => r.email === user?.email)
  const apartment = resident ? apartments.find(a => a.id === resident.apartmentId) : apartments[0]
  const myItems = apartment ? assessmentItems.filter(ai => ai.apartmentId === apartment.id) : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Моите задължения и такси</h1>
        <p className="text-muted-foreground">Преглед на начислените месечни такси и състояние на плащанията.</p>
      </div>

      <div className="grid gap-4">
        {myItems.length > 0 ? (
          myItems.map(item => (
            <Card key={item.id}>
              <CardHeader className="py-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-full text-primary">
                      {item.balance === 0 ? <CheckCircle2 className="h-5 w-5 text-green-600" /> : <Clock className="h-5 w-5" />}
                    </div>
                    <div>
                      <CardTitle className="text-base">Апартамент {apartment?.number} — Сума: {(item.amount / 100).toFixed(2)} лв.</CardTitle>
                      <div className="text-xs text-muted-foreground mt-1">
                        Платено: {(item.paidAmount / 100).toFixed(2)} лв. | Остатък: {(item.balance / 100).toFixed(2)} лв.
                      </div>
                    </div>
                  </div>
                  <Badge variant={item.balance === 0 ? 'outline' : 'destructive'} className={item.balance === 0 ? 'bg-green-50 text-green-700 border-green-200' : ''}>
                    {item.balance === 0 ? 'Платено' : 'Неплатено'}
                  </Badge>
                </div>
              </CardHeader>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Няма намерени задължения.
          </div>
        )}
      </div>
    </div>
  )
}
