import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Expenses() {
  const { expenses, suppliers, cashAccounts } = useData()
  const { role } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')
  const canEdit = ['system_admin', 'property_manager', 'cashier'].includes(role || '')

  const filteredExpenses = expenses.filter(e =>
    e.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    suppliers.find(s => s.id === e.supplierId)?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (e.supplierId && suppliers.find(s => s.id === e.supplierId)?.name.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const getSupplierName = (id?: string) => id ? suppliers.find(s => s.id === id)?.name || id : '—'
  const getAccountName = (id: string) => cashAccounts.find(c => c.id === id)?.name || id

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Разходи</h1>
          <p className="text-muted-foreground">Списък с фактури и разходи за сгради.</p>
        </div>
        {canEdit && (
          <Button asChild>
            <Link to="/expenses/new">
              <Plus className="mr-2 h-4 w-4" /> Нов разход
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle>История на разходите</CardTitle>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Търсене..."
              className="pl-8 w-[250px]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Сграда</TableHead>
                <TableHead>Доставчик</TableHead>
                <TableHead>Сума (лв.)</TableHead>
                <TableHead>Сметка</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead className="text-right">Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredExpenses.map(e => (
                <TableRow key={e.id}>
                  <TableCell>{e.date}</TableCell>
                  <TableCell>{e.buildingId}</TableCell>
                  <TableCell>{getSupplierName(e.supplierId)}</TableCell>
                  <TableCell>{(e.totalAmount / 100).toFixed(2)}</TableCell>
                  <TableCell>{getAccountName(e.cashAccountId)}</TableCell>
                  <TableCell>
                    <Badge variant={e.status === 'paid' ? 'default' : 'secondary'}>
                      {e.status === 'paid' ? 'Платено' : 'Неплатено'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" asChild>
                      <Link to={`/expenses/${e.id}`}> <FileText className="h-4 w-4" /> </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
