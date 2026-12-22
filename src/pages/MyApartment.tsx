import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { useData } from '@/contexts/DataContext'
import { Building2, Home, Users, Wallet } from 'lucide-react'

export function MyApartment() {
  const { user } = useAuth()
  const { apartments, buildings, residents, owners, cashAccounts } = useData()

  // Find apartment linked to user (owner or resident)
  const resident = residents.find(r => r.email === user?.email)
  const apartment = resident ? apartments.find(a => a.id === resident.apartmentId) : apartments[0]
  const building = apartment ? buildings.find(b => b.id === apartment.buildingId) : buildings[0]
  const buildingApartments = building ? apartments.filter(a => a.buildingId === building.id) : []
  const accounts = building ? cashAccounts.filter(ca => ca.buildingId === building.id) : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Моят имот</h1>
        <p className="text-muted-foreground">Информация за вашия дом, сграда и етажна собственост.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Апартамент</CardTitle>
            <Home className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{apartment?.number || 'А-12'}</div>
            <p className="text-xs text-muted-foreground">Етаж {apartment?.floor || 3}, {apartment?.area || 85} кв.м</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Сграда</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{building?.name || 'Сграда'}</div>
            <p className="text-xs text-muted-foreground">{building?.address}, {building?.city}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Идеални части</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{((apartment?.idealParts || 850000) / 10000).toFixed(2)}%</div>
            <p className="text-xs text-muted-foreground">От общите части на сградата</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Общо апартаменти</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{buildingApartments.length}</div>
            <p className="text-xs text-muted-foreground">В цялата сграда</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Финансов баланс и сметки на сградата</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {accounts.map(acc => (
              <div key={acc.id} className="p-4 border rounded-lg">
                <div className="text-sm font-medium text-muted-foreground">{acc.name}</div>
                <div className="text-xl font-bold mt-1">{(acc.currentBalance / 100).toFixed(2)} лв.</div>
                <div className="text-xs text-muted-foreground mt-1 capitalize">Тип: {acc.type}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
