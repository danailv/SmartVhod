import { useState } from 'react'
import { Search, ShieldAlert, Clock, User, Building2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'

export function Audit() {
  const { auditLogs, buildings } = useData()
  const [searchTerm, setSearchTerm] = useState('')

  const filteredLogs = auditLogs.filter(l =>
    l.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.entityName?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getBuildingName = (id?: string) => buildings.find(b => b.id === id)?.name || 'Обща система'

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'create': return <Badge variant="default" className="bg-green-600">Създаване</Badge>
      case 'update': return <Badge variant="secondary">Редакция</Badge>
      case 'delete': return <Badge variant="destructive">Изтриване</Badge>
      case 'payment': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Плащане</Badge>
      default: return <Badge variant="outline">{action}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Одит логове</h1>
          <p className="text-muted-foreground">Пълен одит на действията в системата за сигурност и контрол.</p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Търсене в одит логовете..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4">
        {filteredLogs.length > 0 ? (
          filteredLogs.map(l => (
            <Card key={l.id}>
              <CardHeader className="py-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-muted rounded-full">
                      <ShieldAlert className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{l.entityName}</CardTitle>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
                        <span className="flex items-center gap-1"><User className="h-3 w-3" /> {l.userName} ({l.userRole})</span>
                        <span className="flex items-center gap-1"><Building2 className="h-3 w-3" /> {getBuildingName(l.buildingId)}</span>
                      </div>
                    </div>
                  </div>
                  {getActionBadge(l.action)}
                </div>
              </CardHeader>
              <CardFooter className="py-2 bg-muted/30 border-t flex justify-between text-xs text-muted-foreground">
                <span>Обект: {l.entityType} ({l.entityId})</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {new Date(l.createdAt).toLocaleString('bg-BG')}</span>
              </CardFooter>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Няма намерени одит записи.
          </div>
        )}
      </div>
    </div>
  )
}
