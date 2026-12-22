import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { Wallet, CreditCard, PiggyBank } from 'lucide-react'

export function Accounts() {
  const { cashAccounts, buildings } = useData()

  const getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id

  const getIcon = (type: string) => {
    switch (type) {
      case 'cash': return <Wallet className="h-4 w-4" />
      case 'bank': return <CreditCard className="h-4 w-4" />
      default: return <PiggyBank className="h-4 w-4" />
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Парични сметки</h1>
        <p className="text-muted-foreground">Наличности по каси, банкови сметки и фондове.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {cashAccounts.map(acc => (
          <Card key={acc.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{acc.name}</CardTitle>
              {getIcon(acc.type)}
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{(acc.currentBalance / 100).toFixed(2)} лв.</div>
              <p className="text-xs text-muted-foreground">{getBuildingName(acc.buildingId)}</p>
              {acc.iban && <p className="text-xs font-mono mt-2">{acc.iban}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Всички сметки</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Име</TableHead>
                <TableHead>Сграда</TableHead>
                <TableHead>Тип</TableHead>
                <TableHead>Валута</TableHead>
                <TableHead className="text-right">Наличност</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cashAccounts.map(acc => (
                <TableRow key={acc.id}>
                  <TableCell className="font-medium">{acc.name}</TableCell>
                  <TableCell>{getBuildingName(acc.buildingId)}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{acc.type}</Badge>
                  </TableCell>
                  <TableCell>{acc.currency}</TableCell>
                  <TableCell className="text-right font-bold">{(acc.currentBalance / 100).toFixed(2)} лв.</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
