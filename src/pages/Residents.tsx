import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Filter, ChevronDown, Users, Building2, Home, Mail, Phone, User, X, MoreVertical, Trash2, Edit } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableFooter } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import { toast } from '../components/ui/use-toast'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '../components/ui/dropdown-menu'
import { Separator } from '../components/ui/separator'
import { Select } from '../components/ui/select'

const STATUS_COLORS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  owner: 'default',
  tenant: 'secondary',
  family: 'outline',
  other: 'destructive',
}

const STATUS_LABELS: Record<string, string> = {
  owner: 'Собственик',
  tenant: 'Наемник',
  family: 'Член на семейството',
  other: 'Друг',
}

export function Residents() {
  const { residents, buildings, apartments, owners, deleteResident } = useData()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [buildingFilter, setBuildingFilter] = useState<string>('all')

  const filteredResidents = useMemo(() => {
    return residents.filter(r => {
      const matchesSearch =
        r.firstName.toLowerCase().includes(search.toLowerCase()) ||
        r.lastName.toLowerCase().includes(search.toLowerCase()) ||
        r.email.toLowerCase().includes(search.toLowerCase()) ||
        r.phone.includes(search)
      const matchesStatus = statusFilter === 'all' || r.residencyStatus === statusFilter
      const matchesBuilding = buildingFilter === 'all' || r.buildingId === buildingFilter
      return matchesSearch && matchesStatus && matchesBuilding
    })
  }, [residents, search, statusFilter, buildingFilter])

  const getBuildingName = (buildingId?: string) => {
    if (!buildingId) return '—'
    const building = buildings.find(b => b.id === buildingId)
    return building ? building.name : '—'
  }

  const getApartmentNumber = (apartmentId?: string) => {
    if (!apartmentId) return '—'
    const apt = apartments.find(a => a.id === apartmentId)
    return apt ? `№${apt.number}` : '—'
  }

  const getOwnerNames = (resident: any) => {
    if (!resident.apartmentId) return '—'
    const apt = apartments.find(a => a.id === resident.apartmentId)
    if (!apt || !apt.ownerIds?.length) return '—'
    const ownerNames = apt.ownerIds
      .map(oid => {
        const o = owners.find(ow => ow.id === oid)
        return o ? `${o.firstName} ${o.lastName}` : ''
      })
      .filter(Boolean)
    return ownerNames.length ? ownerNames.join(', ') : '—'
  }

  const handleDelete = async (residentId: string) => {
    if (!confirm('Сигурни ли сте, че искате да изтриете този резидент?')) return
    try {
      await deleteResident(residentId)
      toast({ title: 'Успешно', description: 'Резидентът е изтрит' })
    } catch (error) {
      toast({ title: 'Грешка', description: error instanceof Error ? error.message : 'Неуспешно изтриване', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Резиденти</h1>
          <p className="text-muted-foreground">Управление на резиденти и тяхното местоположение</p>
        </div>
        <Link to="/residents/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Нов резидент
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Търсене по име, имейл, телефон..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              options={[
                { value: 'all', label: 'Всички статуси' },
                { value: 'owner', label: 'Собственик' },
                { value: 'tenant', label: 'Наемник' },
                { value: 'family', label: 'Член на семейството' },
                { value: 'other', label: 'Друг' },
              ]}
              value={statusFilter}
              onValueChange={setStatusFilter}
              placeholder="Всички статуси"
              className="w-full sm:w-48"
            />
            <Select
              options={[
                { value: 'all', label: 'Всички сгради' },
                ...buildings.map(b => ({ value: b.id, label: b.name })),
              ]}
              value={buildingFilter}
              onValueChange={setBuildingFilter}
              placeholder="Всички сгради"
              className="w-full sm:w-64"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="pt-0">
          {filteredResidents.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-medium text-foreground">Няма намерени резиденти</h3>
              <p className="mt-2 text-muted-foreground">
                {search || statusFilter !== 'all' || buildingFilter !== 'all'
                  ? 'Опитайте да промените филтрите'
                  : 'Все още няма добавени резиденти'}
              </p>
              {!search && statusFilter === 'all' && buildingFilter === 'all' && (
                <Link to="/residents/new" className="mt-4 inline-block">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    Добави първи резидент
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Име</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead>Сграда</TableHead>
                    <TableHead>Апартамент</TableHead>
                    <TableHead>Собственици</TableHead>
                    <TableHead>Телефон</TableHead>
                    <TableHead>Имейл</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredResidents.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{r.firstName} {r.lastName}</p>
                          {r.idNumber && <p className="text-xs text-muted-foreground">ЕГН: {r.idNumber}</p>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_COLORS[r.residencyStatus] || 'default'}>
                          {STATUS_LABELS[r.residencyStatus] || r.residencyStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>{getBuildingName(r.buildingId)}</TableCell>
                      <TableCell>{getApartmentNumber(r.apartmentId)}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{getOwnerNames(r)}</TableCell>
                      <TableCell>
                        <a href={`tel:${r.phone}`} className="text-foreground hover:text-primary">
                          {r.phone}
                        </a>
                      </TableCell>
                      <TableCell>
                        {r.email ? (
                          <a href={`mailto:${r.email}`} className="text-foreground hover:text-primary">
                            {r.email}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/residents/${r.id}/edit`}>
                                <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
                                Редактиране
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDelete(r.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                              Изтриване
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={8} className="text-right py-4">
                      <p className="text-sm text-muted-foreground">
                        Показват се {filteredResidents.length} от {residents.length} резиденти
                      </p>
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}