import { useEffect } from 'react'
import { AlertTriangle, PiggyBank, Wallet } from 'lucide-react'
import { ChargesTable } from '../components/common/finance-tables'
import { PageHeader, StatCard } from '../components/common/page'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useNewFees } from '../contexts/AuthContext'
import { bankAccounts } from '../lib/debts'
import { run } from '../lib/run'
import { formatCurrency, sum } from '../lib/utils'

export function MyFees() {
  const { apartments, cashAccounts, buildings, ledger } = useData()
  const ids = apartments.map((a) => a.id)
  const total = (map: Map<string, number>) => sum(ids, (id) => map.get(id) ?? 0)
  const overdue = total(ledger.overdueByApartment)
  const hasNew = useNewFees().length > 0
  // Whoever opens this page has seen them
  useEffect(() => { if (hasNew) void run('markFeesSeen', []) }, [hasNew])
  const banks = bankAccounts({ cashAccounts })

  return (
    <div className="space-y-6">
      <PageHeader title="Моите задължения" />
      <div className="grid gap-3 sm:grid-cols-3 lg:gap-4">
        <StatCard label="За плащане" value={formatCurrency(total(ledger.debtByApartment))} icon={Wallet} />
        <StatCard label="От тях просрочени" value={formatCurrency(overdue)} icon={AlertTriangle} tone={overdue ? 'bad' : undefined} />
        <StatCard label="Авансово платени" value={formatCurrency(total(ledger.creditByApartment))} icon={PiggyBank} />
      </div>
      <Tabs defaultValue="open">
        <TabsList><TabsTrigger value="open">Неплатени</TabsTrigger><TabsTrigger value="all">Всички</TabsTrigger></TabsList>
        <TabsContent value="open"><Card><ChargesTable apartmentIds={ids} onlyOpen /></Card></TabsContent>
        <TabsContent value="all"><Card><ChargesTable apartmentIds={ids} /></Card></TabsContent>
      </Tabs>
      <Card>
        <CardHeader><CardTitle>Как да платите</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>В брой при касиера или с банков превод. Като основание напишете номера на апартамента: {apartments.map((a) => a.number).join(', ')}.</p>
          {banks.map((a) => <p key={a.id}><span className="font-medium">{buildings.find((b) => b.id === a.buildingId)?.name}</span>{a.bankName && `, ${a.bankName}`}<span className="block break-all font-mono">{a.iban}</span></p>)}
        </CardContent>
      </Card>
    </div>
  )
}
