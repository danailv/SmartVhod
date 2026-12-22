import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Megaphone, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Announcements() {
  const { announcements, buildings } = useData()
  const { role, user } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')
  const canEdit = ['system_admin', 'property_manager', 'board_member'].includes(role || '')

  const filteredAnnouncements = announcements.filter(a =>
    (a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (a.buildingId && buildings.find(b => b.id === a.buildingId)?.name.toLowerCase().includes(searchTerm.toLowerCase()))) &&
    // Basic filter: show announcements for buildings the user has access to or global ones
    (role === 'system_admin' || !user?.buildingIds?.length || (a.buildingId && user.buildingIds.includes(a.buildingId)))
  )

  const getBuildingName = (id: string | undefined) => id ? buildings.find(b => b.id === id)?.name || id : 'Глобално'

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Съобщения</h1>
          <p className="text-muted-foreground">Информационни съобщения за собственици и обитатели.</p>
        </div>
        {canEdit && (
          <Button asChild>
            <Link to="/announcements/new">
              <Plus className="mr-2 h-4 w-4" /> Ново съобщение
            </Link>
          </Button>
        )}
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Търсене на съобщение..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-6">
        {filteredAnnouncements.length > 0 ? (
          filteredAnnouncements.map(a => (
            <Card key={a.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-full text-primary">
                      <Megaphone className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {getBuildingName(a.buildingId)}
                      </div>
                      <CardTitle className="text-xl">{a.title}</CardTitle>
                    </div>
                  </div>
                  <Badge variant={a.type === 'urgent' ? 'destructive' : 'secondary'}>
                    {a.type === 'urgent' ? 'Срочно' : 'Нормално'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-line">{a.content}</p>
              </CardContent>
              <CardFooter className="flex justify-between text-xs text-muted-foreground border-t pt-4">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {new Date(a.createdAt).toLocaleString('bg-BG')}
                </div>
              </CardFooter>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Няма налични съобщения.
          </div>
        )}
      </div>
    </div>
  )
}
