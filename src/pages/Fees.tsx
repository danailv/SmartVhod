import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2, Search, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Fees() {
  const { feeTypes, feeRules, deleteFeeType, deleteFeeRule } = useData()
  const { role } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')
  const canEdit = ['system_admin', 'property_manager'].includes(role || '')

  const filteredFeeTypes = feeTypes.filter(ft =>
    ft.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ft.description?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getFeeRuleForType = (typeId: string) => feeRules.filter(fr => fr.feeTypeId === typeId)

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Такси и правила</h1>
          <p className="text-muted-foreground">Управление на типовете такси и правилата за изчисление.</p>
        </div>
        {canEdit && (
          <Button asChild>
            <Link to="/fees/new">
              <Plus className="mr-2 h-4 w-4" /> Нов тип такса
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle>Типове такси</CardTitle>
          <div className="flex items-center space-x-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Търсене..."
                className="pl-8 w-[250px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Име</TableHead>
                <TableHead>Категория</TableHead>
                <TableHead>Метод по подразбиране</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead className="text-right">Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredFeeTypes.map((type) => (
                <TableRow key={type.id}>
                  <TableCell className="font-medium">
                    <div>{type.name}</div>
                    <div className="text-xs text-muted-foreground">{type.description}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{type.category}</Badge>
                  </TableCell>
                  <TableCell>{type.defaultCalculationMethod === 'ideal_parts' ? 'Идеални части' : 'Фиксирана сума'}</TableCell>
                  <TableCell>
                    <Badge variant={type.isActive ? 'default' : 'secondary'}>
                      {type.isActive ? 'Активна' : 'Неактивна'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit && (
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" asChild>
                          <Link to={`/fees/${type.id}/edit`}>
                            <Pencil className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteFeeType(type.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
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
