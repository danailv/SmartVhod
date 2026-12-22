import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckSquare, XSquare, HelpCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Voting() {
  const { meetings } = useData()
  const { role } = useAuth()

  // Find open meetings with voting enabled
  const openMeetings = meetings.filter(m => m.status === 'published')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Електронно гласуване</h1>
        <p className="text-muted-foreground">Гласувайте онлайн за решения, взети на общите събрания.</p>
      </div>

      <div className="grid gap-6">
        {openMeetings.length > 0 ? (
          openMeetings.map(m => (
            <Card key={m.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle>{m.title}</CardTitle>
                  <Badge>Отворено</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">{m.description}</p>
                <div className="space-y-2">
                  <p className="font-medium">Дневен ред:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {m.agendaItems.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between">
                        <span>{item.title}</span>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline"><CheckSquare className="h-4 w-4 mr-1" /> ЗА</Button>
                          <Button size="sm" variant="outline"><XSquare className="h-4 w-4 mr-1" /> ПРОТИВ</Button>
                          <Button size="sm" variant="outline"><HelpCircle className="h-4 w-4 mr-1" /> ВЪЗДЪРЖАЛ СЕ</Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-muted-foreground flex flex-col items-center gap-2">
            <AlertCircle className="h-10 w-10 text-muted" />
            <p>Няма активни гласувания в момента.</p>
          </div>
        )}
      </div>
    </div>
  )
}
