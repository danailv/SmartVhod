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

export function Payments() {
  const { payments, owners } = useData()
  const { role } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')
  const canEdit = ['system_admin', 'property_manager', 'cashier'].includes(role || '')

  const filteredPayments = payments.filter(p =>
    (p.reference || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    owners.find(o => o.id === p.ownerId)?.lastName.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getOwnerName = (id: string) => {
    const owner = owners.find(o => o.id === id)
    return owner ? `${owner.firstName} ${owner.lastName}` : id
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Плащания</h1>
          <p className="text-muted-foreground">Управление на входящи плащания от собственици.</p>
        </div>
        {canEdit && (
          <Button asChild>
            <Link to="/payments/new">
              <Plus className="mr-2 h-4 w-4" /> Ново плащане
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle>История на плащанията</CardTitle>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Собственик или референция..."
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
                <TableHead>Собственик</TableHead>
                <TableHead>Сума</TableHead>
                <TableHead>Метод</TableHead>
                <TableHead>Референция</TableHead>
                <TableHead>Статус</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.paymentDate}</TableCell>
                  <TableCell>{getOwnerName(p.ownerId)}</TableCell>
                  <TableCell>{(p.amount / 100).toFixed(2)} лв.</TableCell>
                  <TableCell>{p.paymentMethod === 'bank_transfer' ? 'Банков превод' : 'Каса'}</TableCell>
                  <TableCell>{p.reference || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={p.status === 'completed' ? 'default' : 'secondary'}>
                      {p.status === 'completed' ? 'Завършено' : 'Висящо'}
                    </Badge>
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
