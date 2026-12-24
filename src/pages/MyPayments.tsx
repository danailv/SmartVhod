import { PaymentsTable } from '../components/common/finance-tables'
import { PageHeader } from '../components/common/page'
import { Card } from '../components/ui/card'
import { useData } from '../contexts/AuthContext'
import { formatCurrency, sum } from '../lib/utils'

export function MyPayments() {
  const { payments } = useData()
  return (
    <div className="space-y-6">
      <PageHeader title="Моите плащания" description={`Общо платени: ${formatCurrency(sum(payments.filter((p) => p.status === 'completed'), (p) => p.amount))}`} />
      <Card><PaymentsTable payments={payments} empty="Още нямате плащания." /></Card>
    </div>
  )
}
