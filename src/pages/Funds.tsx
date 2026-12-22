import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/contexts/DataContext'
import { Target, TrendingUp } from 'lucide-react'

export function Funds() {
  const { targetFunds, buildings } = useData()

  const getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Целеви фондове</h1>
        <p className="text-muted-foreground">Проследяване на събирането на средства за големи проекти.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {targetFunds.map(fund => {
          const progress = (fund.currentAmount / fund.targetAmount) * 100
          return (
            <Card key={fund.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle>{fund.name}</CardTitle>
                  <Target className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardDescription>{getBuildingName(fund.buildingId)}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{fund.description}</p>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Напредък</span>
                    <span className="font-medium">{progress.toFixed(1)}%</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Събрани</p>
                    <p className="text-lg font-bold">{(fund.currentAmount / 100).toFixed(0)} лв.</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Цел</p>
                    <p className="text-lg font-bold">{(fund.targetAmount / 100).toFixed(0)} лв.</p>
                  </div>
                </div>
                <div className="pt-2">
                  <Badge variant={fund.isActive ? 'default' : 'secondary'}>
                    {fund.isActive ? 'Активен' : 'Приключен'}
                  </Badge>
                  <span className="text-xs text-muted-foreground ml-2">Краен срок: {fund.targetDate}</span>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
