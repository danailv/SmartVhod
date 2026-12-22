import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, Plus, Filter, ChevronDown, Users, Mail, Phone, Building2, MoreVertical, Edit, Trash2, Eye, Briefcase } from 'lucide-react'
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
import type { Owner, Apartment, Building, Ownership } from '../types/entities'

export function Owners() {
  const { owners, buildings, apartments, deleteOwner } = useData()
  const [search, setSearch] = useState('')
  const [buildingFilter, setBuildingFilter] = useState('')
  const [companyFilter, setCompanyFilter] = useState<string>('all')
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'lastName', direction: 'asc' })

  // Build a map of ownerships to buildings for filtering
  const ownerBuildingIds = useMemo(() => {
    const map = new Map<string, string[]>()
    owners.forEach(owner => {
      const buildingIds = [...new Set(owner.ownerships.map(o => o.buildingId))]
      map.set(owner.id, buildingIds)
    })
    return map
  }, [owners])

  const filteredOwners = useMemo(() => {
    return owners
      .filter(owner => {
        const fullName = `${owner.firstName} ${owner.lastName}`.toLowerCase()
        const matchesSearch = fullName.includes(search.toLowerCase()) ||
          owner.email?.toLowerCase().includes(search.toLowerCase()) ||
          owner.phone?.includes(search) ||
          owner.companyName?.toLowerCase().includes(search.toLowerCase()) ||
          ownerBuildingIds.get(owner.id)?.some(bid => buildings.find(b => b.id === bid)?.name.toLowerCase().includes(search.toLowerCase()))

        const ownerBuildingIdsList = ownerBuildingIds.get(owner.id) || []
        const matchesBuilding = !buildingFilter || ownerBuildingIdsList.includes(buildingFilter)

        const matchesCompany = companyFilter === 'all' ||
          (companyFilter === 'company' && owner.isCompany) ||
          (companyFilter === 'individual' && !owner.isCompany)

        return matchesSearch && matchesBuilding && matchesCompany
      })
      .sort((a, b) => {
        let aVal: any
        let bVal: any
        if (sortConfig.key === 'name') {
          aVal = `${a.firstName} ${a.lastName}`.toLowerCase()
          bVal = `${b.firstName} ${b.lastName}`.toLowerCase()
        } else if (sortConfig.key === 'building') {
          const aBuildingIds = ownerBuildingIds.get(a.id) || []
          const bBuildingIds = ownerBuildingIds.get(b.id) || []
          aVal = aBuildingIds[0] ? buildings.find(b => b.id === aBuildingIds[0])?.name || '' : ''
          bVal = bBuildingIds[0] ? buildings.find(b => b.id === bBuildingIds[0])?.name || '' : ''
        } else {
          aVal = a[sortConfig.key as keyof Owner]
          bVal = b[sortConfig.key as keyof Owner]
        }
        if (typeof aVal === 'string') {
          aVal = aVal.toLowerCase()
          bVal = bVal.toLowerCase()
        }
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
  }, [owners, buildings, search, buildingFilter, companyFilter, sortConfig, ownerBuildingIds])

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const handleDelete = async (id: string) => {
    if (window.confirm('Сигурни ли сте, че искате да изтриете този собственик?')) {
      try {
        await deleteOwner(id)
      } catch (error) {
        alert('Грешка при изтриване: ' + (error instanceof Error ? error.message : 'Неизвестна грешка'))
      }
    }
  }

  const getOwnerApartments = (ownerId: string) => {
    return apartments.filter(a => a.ownerIds.includes(ownerId))
  }

  const getOwnerBuildings = (owner: Owner) => {
    const buildingIds = [...new Set(owner.ownerships.map(o => o.buildingId))]
    return buildingIds.map(id => buildings.find(b => b.id === id)).filter(Boolean) as Building[]
  }

  const getTotalIdealParts = (owner: Owner) => {
    return owner.ownerships.filter(o => o.isActive).reduce((sum, o) => sum + o.idealParts, 0)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Собственици</h1>
          <p className="text-muted-foreground">Управление на собственици на апартаменти</p>
        </div>
        <Button asChild>
          <Link to="/owners/new">
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Нов собственик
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
                placeholder="Търсене по име, имейл, телефон, фирма..."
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
              value={buildingFilter}
              onValueChange={setBuildingFilter}
              placeholder="Всички сгради"
              className="w-full sm:w-48"
            />
            <Select
              options={[
                { value: 'all', label: 'Всички' },
                { value: 'individual', label: 'Физически лица' },
                { value: 'company', label: 'Юридически лица' },
              ]}
              value={companyFilter}
              onValueChange={setCompanyFilter}
              placeholder="Тип"
              className="w-full sm:w-40"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {filteredOwners.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-medium text-foreground mb-2">Няма намерени собственици</h3>
              <p className="text-muted-foreground mb-4">{search || buildingFilter || companyFilter !== 'all' ? 'Опитайте с други филтри' : 'Все още нямате добавени собственици'}</p>
              {!search && !buildingFilter && companyFilter === 'all' && (
                <Button asChild>
                  <Link to="/owners/new">
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    Добави първи собственик
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('name')}>
                      Име <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead>Телефон</TableHead>
                    <TableHead>Имейл</TableHead>
                    <TableHead>Тип</TableHead>
                    <TableHead className="cursor-pointer hover:bg-accent" onClick={() => handleSort('building')}>
                      Сгради <ChevronDown className="inline h-3 w-3 ml-1" aria-hidden="true" />
                    </TableHead>
                    <TableHead>Апартаменти</TableHead>
                    <TableHead>Идеални части</TableHead>
                    <TableHead>ДДС номер</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOwners.map(owner => {
                    const ownerApartments = getOwnerApartments(owner.id)
                    const ownerBuildings = getOwnerBuildings(owner)
                    const totalIdealParts = getTotalIdealParts(owner)
                    return (
                      <TableRow key={owner.id}>
                        <TableCell className="font-medium">
                          <div>
                            <div className="flex items-center gap-2">
                              {owner.isCompany && <Briefcase className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                              <span>{owner.firstName} {owner.lastName}</span>
                            </div>
                            {owner.companyName && (
                              <div className="text-sm text-muted-foreground">{owner.companyName}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {owner.phone ? (
                            <div className="flex items-center gap-1">
                              <Phone className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                              {owner.phone}
                            </div>
                          ) : '-'}
                        </TableCell>
                        <TableCell>
                          {owner.email ? (
                            <div className="flex items-center gap-1">
                              <Mail className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                              {owner.email}
                            </div>
                          ) : '-'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={owner.isCompany ? 'default' : 'outline'}>
                            {owner.isCompany ? 'Юридическо лице' : 'Физическо лице'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {ownerBuildings.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {ownerBuildings.slice(0, 3).map(b => (
                                <Badge key={b.id} variant="outline" className="text-xs">
                                  {b.name}
                                </Badge>
                              ))}
                              {ownerBuildings.length > 3 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{ownerBuildings.length - 3} още
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {ownerApartments.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {ownerApartments.slice(0, 5).map(apt => (
                                <Badge key={apt.id} variant="outline" className="text-xs">
                                  {apt.number}
                                </Badge>
                              ))}
                              {ownerApartments.length > 5 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{ownerApartments.length - 5}
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-right">{totalIdealParts}</TableCell>
                        <TableCell>
                          {owner.vatNumber ? (
                            <Badge variant="secondary">Има ДДС</Badge>
                          ) : (
                            <span className="text-muted-foreground">Няма</span>
                          )}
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
                                <Link to={`/owners/${owner.id}`}>
                                  <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Преглед
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild>
                                <Link to={`/owners/${owner.id}/edit`}>
                                  <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Редактиране
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleDelete(owner.id)}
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
            Показвани {filteredOwners.length} от {owners.length} собственици
          </p>
        </div>
      </Card>
    </div>
  )
}