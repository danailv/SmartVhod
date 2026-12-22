import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, AlertCircle, Clock, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Complaints() {
  const { complaints, buildings } = useData()
  const { role, user } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')

  const filteredComplaints = complaints.filter(c =>
    (c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    buildings.find(b => b.id === c.buildingId)?.name.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (role === 'system_admin' || role === 'property_manager' || c.reporterId === user?.id)
  )

  const getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open': return <Badge variant="destructive">Отворен</Badge>
      case 'in_progress': return <Badge variant="secondary">В процес</Badge>
      case 'resolved': return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Решен</Badge>
      default: return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Сигнали и оплаквания</h1>
          <p className="text-muted-foreground">Управление на подадените сигнали за нередности.</p>
        </div>
        <Button asChild>
          <Link to="/complaints/new">
            <Plus className="mr-2 h-4 w-4" /> Нов сигнал
          </Link>
        </Button>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Търсене на сигнал..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-6">
        {filteredComplaints.length > 0 ? (
          filteredComplaints.map(c => (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-full text-primary">
                      <AlertCircle className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {getBuildingName(c.buildingId)}
                      </div>
                      <CardTitle className="text-xl">{c.title}</CardTitle>
                    </div>
                  </div>
                  {getStatusBadge(c.status)}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-line">{c.description}</p>
                {c.resolution && (
                  <div className="mt-4 p-3 bg-muted rounded-md text-sm">
                    <p className="font-semibold flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Решение:</p>
                    <p>{c.resolution}</p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="flex justify-between text-xs text-muted-foreground border-t pt-4">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {new Date(c.createdAt).toLocaleString('bg-BG')}
                </div>
              </CardFooter>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            Няма подадени сигнали.
          </div>
        )}
      </div>
    </div>
  )
}
