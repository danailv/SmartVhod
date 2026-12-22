import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, FileText, CheckCircle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Assessments() {
  const { assessments, feeTypes, buildings } = useData()
  const { role } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')
  const canEdit = ['system_admin', 'property_manager'].includes(role || '')

  const filteredAssessments = assessments.filter(a =>
    a.period.includes(searchTerm) ||
    buildings.find(b => b.id === a.buildingId)?.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getFeeTypeName = (id: string) => feeTypes.find(ft => ft.id === id)?.name || id
  const getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Начисления</h1>
          <p className="text-muted-foreground">Управление на месечни начисления и разпределения.</p>
        </div>
        {canEdit && (
          <Button asChild>
            <Link to="/assessments/new">
              <Plus className="mr-2 h-4 w-4" /> Генериране на начисления
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle>История на начисленията</CardTitle>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Период или сграда..."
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
                <TableHead>Период</TableHead>
                <TableHead>Сграда</TableHead>
                <TableHead>Тип такса</TableHead>
                <TableHead>Обща сума</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead className="text-right">Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAssessments.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.period}</TableCell>
                  <TableCell>{getBuildingName(a.buildingId)}</TableCell>
                  <TableCell>{getFeeTypeName(a.feeTypeId)}</TableCell>
                  <TableCell>{(a.totalAmount / 100).toFixed(2)} лв.</TableCell>
                  <TableCell>
                    <Badge variant={a.status === 'published' ? 'default' : 'secondary'}>
                      {a.status === 'published' ? 'Публикувано' : 'Затворено'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" asChild>
                      <Link to={`/assessments/${a.id}`}>
                        <FileText className="h-4 w-4" />
                      </Link>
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
