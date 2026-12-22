import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, MoreHorizontal, Edit, Trash2, Building2, Users, DollarSign, MapPin } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Badge } from '../components/ui/badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableFooter } from '../components/ui/table'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '../components/ui/dropdown-menu'
import { formatCurrency, formatDate } from '../lib/utils'
import { cn } from '../lib/utils'
import { toast } from '../components/ui/use-toast'

export function Buildings() {
  const { buildings, deleteBuilding, refresh } = useData()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBuilding, setSelectedBuilding] = useState<string | null>(null)

  const filteredBuildings = buildings.filter(building =>
    building.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    building.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
    building.city.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleDelete = async (id: string) => {
    if (window.confirm('Сигурни ли сте, че искате да изтриете тази сграда?')) {
      try {
        await deleteBuilding(id)
        toast({ title: 'Сградата е изтрита', variant: 'success' })
      } catch {
        toast({ title: 'Грешка при изтриване', variant: 'destructive' })
      }
    }
  }

  const getApartmentCount = (buildingId: string) => {
    // This would come from the data context in a real implementation
    return Math.floor(Math.random() * 20) + 5
  }

  const getOwnerCount = (buildingId: string) => {
    return Math.floor(Math.random() * 15) + 3
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Сгради</h1>
          <p className="text-muted-foreground mt-1">Управление на сгради и входове</p>
        </div>
        <Button asChild>
          <Link to="/buildings/new">
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Нова сграда
          </Link>
        </Button>
      </div>

      {/* Search and Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                placeholder="Търсене по име, адрес, ЕИК..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => refresh()}>
                Обнови
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Buildings Table */}
      <Card>
        <CardContent className="p-0">
          {filteredBuildings.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
              <h3 className="text-lg font-medium text-foreground mb-2">Няма намерени сгради</h3>
              <p className="text-muted-foreground mb-4">{searchQuery ? 'Опитайте с друг търсащ термин' : 'Все още нямате добавени сгради'}</p>
              {!searchQuery && (
                <Button asChild>
                  <Link to="/buildings/new">
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    Добавете първа сграда
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Име</TableHead>
                    <TableHead>Адрес</TableHead>
                    <TableHead>Град</TableHead>
                    <TableHead>Входове</TableHead>
                    <TableHead>Етажи</TableHead>
                    <TableHead>Апартаменти</TableHead>
                    <TableHead>Собственици</TableHead>
                    <TableHead className="w-48">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBuildings.map((building, index) => (
                    <TableRow key={building.id}>
                      <TableCell className="text-muted-foreground">{index + 1}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{building.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <MapPin className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                          <span>{building.address}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">{building.city}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{building.totalEntrances || 1}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{building.totalFloors || 1}</Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{getApartmentCount(building.id)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{getOwnerCount(building.id)}</span>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/buildings/${building.id}`}>
                                Преглед
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link to={`/buildings/${building.id}/edit`}>
                                <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
                                Редакция
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDelete(building.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                              Изтрий
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}