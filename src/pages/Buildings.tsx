import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, MapPin, Plus } from 'lucide-react'
import { EmptyState, PageHeader, SearchInput } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { formatCurrency, matches, sum } from '../lib/utils'

export function Buildings() {
  const { buildings, apartments, entrances, ledger } = useData()
  const { canEdit } = useUser()
  const [query, setQuery] = useState('')
  const rows = buildings.filter((b) => matches(query, b.name, b.address, b.city))

  return (
    <div className="space-y-6">
      <PageHeader title="Сгради" actions={canEdit('buildings') && <Button asChild><Link to="/buildings/new"><Plus /> Нова сграда</Link></Button>} />
      <SearchInput value={query} onChange={setQuery} placeholder="Име, адрес или град" />
      {rows.length === 0 ? (
        <Card><EmptyState icon={Building2} title={query ? 'Няма сгради, които отговарят на търсенето.' : 'Още няма добавени сгради.'} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((building) => {
            const own = apartments.filter((a) => a.buildingId === building.id)
            const debt = sum(own, (a) => ledger.overdueByApartment.get(a.id) ?? 0)
            return (
              <Link key={building.id} to={`/buildings/${building.id}`} className="rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardContent className="space-y-4 pt-4 sm:pt-6">
                    <div>
                      <h2 className="font-semibold">{building.name}</h2>
                      <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{building.address}, {building.city}</p>
                    </div>
                    <dl className="grid grid-cols-3 gap-2 text-sm">
                      <div><dt className="text-muted-foreground">Апартаменти</dt><dd className="font-medium">{own.length}</dd></div>
                      <div><dt className="text-muted-foreground">Входове</dt><dd className="font-medium">{entrances.filter((e) => e.buildingId === building.id).length}</dd></div>
                      <div><dt className="text-muted-foreground">Просрочени</dt><dd className={debt ? 'font-medium text-destructive' : 'font-medium'}>{formatCurrency(debt)}</dd></div>
                    </dl>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
