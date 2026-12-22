import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Calendar, MapPin, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Meetings() {
  const { meetings, buildings } = useData()
  const { role } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')
  const canEdit = ['system_admin', 'property_manager', 'board_member'].includes(role || '')

  const filteredMeetings = meetings.filter(m =>
    m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    buildings.find(b => b.id === m.buildingId)?.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft': return <Badge variant="secondary">Чернова</Badge>
      case 'published': return <Badge variant="default">Публикувано</Badge>
      case 'completed': return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Приключено</Badge>
      case 'cancelled': return <Badge variant="destructive">Отменено</Badge>
      default: return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Общи събрания</h1>
          <p className="text-muted-foreground">Организиране и управление на общи събрания на собствениците.</p>
        </div>
        {canEdit && (
          <Button asChild>
            <Link to="/meetings/new">
              <Plus className="mr-2 h-4 w-4" /> Ново събрание
            </Link>
          </Button>
        )}
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Търсене на събрание..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {filteredMeetings.map(m => (
          <Card key={m.id} className="flex flex-col">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">
                    {getBuildingName(m.buildingId)}
                  </div>
                  <CardTitle className="text-xl">{m.title}</CardTitle>
                </div>
                {getStatusBadge(m.status)}
              </div>
            </CardHeader>
            <CardContent className="flex-1 space-y-4">
              <p className="text-sm text-muted-foreground line-clamp-2">{m.description}</p>

              <div className="grid gap-2">
                <div className="flex items-center text-sm">
                  <Calendar className="mr-2 h-4 w-4 text-muted-foreground" />
                  {new Date(m.scheduledAt).toLocaleString('bg-BG')}
                </div>
                <div className="flex items-center text-sm">
                  <MapPin className="mr-2 h-4 w-4 text-muted-foreground" />
                  {m.location}
                </div>
                <div className="flex items-center text-sm">
                  <Users className="mr-2 h-4 w-4 text-muted-foreground" />
                  {m.meetingType === 'ordinary' ? 'Редовно' : 'Вънредно'} събрание
                </div>
              </div>
            </CardContent>
            <CardFooter className="border-t pt-4">
              <Button variant="outline" className="w-full" asChild>
                <Link to={`/meetings/${m.id}`}>Преглед на детайли</Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  )
}
