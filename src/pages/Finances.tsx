import { Banknote, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react'
import { ReportTable } from '../components/common/report-table'
import { PageHeader, StatCard } from '../components/common/page'
import { Card, CardHeader, CardTitle } from '../components/ui/card'
import { useData } from '../contexts/AuthContext'
import { accountReport, expenseReport, fundReport, monthlyReport } from '../lib/reports'
import { cashFlow } from '../lib/selectors'
import { currentPeriod, endOfPeriod, formatCurrency, lastPeriods, sum } from '../lib/utils'

/** For owners and residents: the totals of the building, without who paid what. */
export function Finances() {
  const data = useData()
  const from = `${lastPeriods(12)[0]}-01`
  const input = { data, buildingId: '', from, to: endOfPeriod(currentPeriod()) }
  const year = cashFlow(data.transactions, input.from, input.to)
  const balance = (types: string[]) => sum(data.cashAccounts.filter((a) => types.includes(a.type)), (a) => data.ledger.balanceByAccount.get(a.id) ?? 0)
  const reports = [monthlyReport(input), expenseReport(input), accountReport(input), fundReport(input)].filter((r) => r.rows.length > 0)

  return (
    <div className="space-y-6">
      <PageHeader title="Финанси на сградата" description="Общите суми за последните 12 месеца. Плащанията на отделните апартаменти не се показват." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Каса и банка" value={formatCurrency(balance(['cash', 'bank']))} icon={Banknote} />
        <StatCard label="Фондове" value={formatCurrency(balance(['maintenance_fund', 'repair_fund', 'target_fund']))} icon={PiggyBank} />
        <StatCard label="Приходи" value={formatCurrency(year.income)} icon={TrendingUp} />
        <StatCard label="Разходи" value={formatCurrency(year.expenses)} icon={TrendingDown} />
      </div>
      {reports.map((report) => (
        <Card key={report.title}><CardHeader><CardTitle>{report.title}</CardTitle></CardHeader><ReportTable report={report} /></Card>
      ))}
    </div>
  )
}
