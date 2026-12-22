import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import { useData } from '@/contexts/DataContext'

export function Reports() {
  const { payments, expenses } = useData()

  // Prepare data for income vs expense chart
  const monthlyData = [
    { month: 'Ян', income: 4500, expense: 3200 },
    { month: 'Фев', income: 5200, expense: 3800 },
    { month: 'Мар', income: 4800, expense: 4100 },
    { month: 'Апр', income: 6100, expense: 3500 },
    { month: 'Май', income: 5500, expense: 3900 },
    { month: 'Юни', income: 5900, expense: 4200 },
  ]

  const categoryData = [
    { name: 'Електричество', value: 1200 },
    { name: 'Вода', value: 800 },
    { name: 'Поддръжка', value: 1500 },
    { name: 'Управление', value: 2000 },
    { name: 'Други', value: 500 },
  ]

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8']

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Финансови отчети</h1>
        <p className="text-muted-foreground">Анализ на приходите, разходите и събираемостта.</p>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Общ преглед</TabsTrigger>
          <TabsTrigger value="income">Приходи</TabsTrigger>
          <TabsTrigger value="expenses">Разходи</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
            <Card className="col-span-4">
              <CardHeader>
                <CardTitle>Приходи срещу Разходи</CardTitle>
              </CardHeader>
              <CardContent className="pl-2">
                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="income" fill="#10b981" name="Приходи" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" fill="#f43f5e" name="Разходи" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="col-span-3">
              <CardHeader>
                <CardTitle>Разходи по категории</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
