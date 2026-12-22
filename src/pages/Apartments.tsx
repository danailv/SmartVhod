import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, Plus, Filter, ChevronDown, Building2, Home, Warehouse, Users, DollarSign, MoreVertical, Edit, Trash2, Eye } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Select } from '../components/ui/select'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/table'
import { Badge } from '../components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '../components/ui/dropdown-menu'
import { formatCurrency } from '../lib/utils'

function getOwnerDisplayName(owner: any) {
  return `${owner.firstName} ${owner.lastName}`.trim()
}

function getOwnerApartmentNumbers(owner: any, apartments: any[], buildingId: string) {
  const ownerships = owner.ownerships?.filter((own: any) => own.buildingId === buildingId && own.isActive) || []
  return ownerships
    .map((own: any) => apartments.find(a => a.id === own.apartmentId)?.number)
    .filter(Boolean)
}

function getApartmentTypeLabel(type: string) {
  const labels: Record<string, string> = {
    residential: 'Жилищен',
    commercial: 'Търговски',
    office: 'Офис',
    garage: 'Гараж',
    storage: 'Склад',
  }
  return labels[type] || type
}

function getApartmentTypeIcon(type: string) {
  switch (type) {
    case 'residential': return <Home className="mr-1 h-3 w-3" aria-hidden="true" />
    case 'commercial': return <Warehouse className="mr-1 h-3 w-3" aria-hidden="true" />
    case 'office': return <Building2 className="mr-1 h-3 w-3" aria-hidden="true" />
    case 'garage': return <Building2 className="mr-1 h-3 w-3" aria-hidden="true" />
    case 'storage': return <Warehouse className="mr-1 h-3 w-3" aria-hidden="true" />
    default: return null
  }
}

export function Apartments() {
  const { apartments, buildings, entrances, owners, deleteApartment } = useData()
  const [search, setSearch] = useState('')
  const [buildingFilter, setBuildingFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'number', direction: 'asc' })

  const filteredApartments = useMemo(() => {
    return apartments
      .filter(apartment => {
        const building = buildings.find(b => b.id === apartment.buildingId)
        const matchesSearch = apartment.number.toLowerCase().includes(search.toLowerCase()) ||
          building?.name.toLowerCase().includes(search.toLowerCase())
        const matchesBuilding = !buildingFilter || apartment.buildingId === buildingFilter
        const matchesType = !typeFilter || apartment.type === typeFilter
        const isActive = apartment.status !== 'vacant'
        const matchesStatus = !statusFilter || (statusFilter === 'active' ? isActive : !isActive)
        return matchesSearch && matchesBuilding && matchesType && matchesStatus
      })
      .sort((a, b) => {
        let aVal: any = a[sortConfig.key as keyof typeof a]
        let bVal: any = b[sortConfig.key as keyof typeof b]
        if (typeof aVal === 'string') {
          aVal = aVal.toLowerCase()
          bVal = bVal.toLowerCase()
        }
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
  }, [apartments, buildings, search, buildingFilter, typeFilter, statusFilter, sortConfig])

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const handleDelete = async (id: string) => {
    if (window.confirm('Сигурни ли сте, че искате да изтриете този апартамент?')) {
      try {
        await deleteApartment(id)
      } catch (error) {
        alert('Грешка при изтриване: ' + (error instanceof Error ? error.message : 'Неизвестна грешка'))
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Апартаменти</h1>
          <p className="text-muted-foreground">Управление на апартаменти в сградите</p>
        </div>
        <Button asChild>
          <Link to="/apartments/new">
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Нов апартамент
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Търсене по номер, сграда..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              options={[
                { value: '', label: 'Всички сгради' },
                ...buildings.map(b => ({ value: b.id, label: b.name })),
              ]}
              onValueChange={setBuildingFilter}
            />
            <Select
              options={[
                { value: '', label: 'Всички типове' },
                { value: 'residential', label: 'Жилищен' },
                { value: 'commercial', label: 'Търговски' },
                { value: 'office', label: 'Офис' },
                { value: 'garage', label: 'Гараж' },
                { value: 'storage', label: 'Склад' },
              ]}
              onValueChange={setTypeFilter}
            />
            <Select
              options={[
                { value: '', label: 'Всички' },
                { value: 'active', label: 'Активни' },
                { value: 'inactive', label: 'Неактивни' },
              ]}
              onValueChange={setStatusFilter}
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {filteredApartments.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-medium text-foreground mb-2">Няма намерени апартаменти</h3>
              <p className="text-muted-foreground mb-4">{search || buildingFilter || typeFilter || statusFilter ? 'Опитайте с други филтри' : 'Все още нямате добавени апартаменти'}</p>
              {!search && !buildingFilter && !typeFilter && !statusFilter && (
                <Button asChild>
                  <Link to="/apartments/new">
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    Добави първи апартамент
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('number')}>
                      № <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('buildingId')}>
                      Сграда <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('floor')}>
                      Етаж <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('area')}>
                      Площ (кв.м) <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('idealParts')}>
                      Идеални части <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('type')}>
                      Тип <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead>Собственик</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredApartments.map(apartment => {
                    const building = buildings.find(b => b.id === apartment.buildingId)
                    const primaryOwnerId = apartment.ownerIds?.[0]
                    const owner = primaryOwnerId ? owners.find(o => o.id === primaryOwnerId) : null
                    const isActive = apartment.status !== 'vacant'
                    return (
                      <TableRow key={apartment.id}>
                        <TableCell className="font-medium">{apartment.number}</TableCell>
                        <TableCell>{building?.name || '—'}</TableCell>
                        <TableCell>{apartment.floor}</TableCell>
                        <TableCell>{apartment.area}</TableCell>
                        <TableCell>{apartment.idealParts}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {getApartmentTypeIcon(apartment.type)}
                            {getApartmentTypeLabel(apartment.type)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {owner ? (
                            <div>
                              <p className="font-medium">{getOwnerDisplayName(owner)}</p>
                              <p className="text-xs text-muted-foreground">
                                {getOwnerApartmentNumbers(owner, apartments, apartment.buildingId).join(', ') || 'няма апартаменти'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Няма собственик</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={isActive ? 'success' : 'secondary'}>
                            {isActive ? 'Активен' : 'Неактивен'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuLabel>Действия</DropdownMenuLabel>
                              <DropdownMenuItem asChild>
                                <Link to={`/apartments/${apartment.id}`}>
                                  <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Преглед
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild>
                                <Link to={`/apartments/${apartment.id}/edit`}>
                                  <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Редактиране
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleDelete(apartment.id)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                                Изтриване
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
        <div className="px-4 py-3 border-t bg-muted/30">
          <p className="text-sm text-muted-foreground">
            Показвани {filteredApartments.length} от {apartments.length} апартаменти
          </p>
        </div>
      </Card>
    </div>
  )
}