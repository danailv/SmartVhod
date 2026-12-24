import { Link, useParams } from 'react-router-dom'
import { Printer, Undo2 } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { DetailList, NotFoundCard, PageHeader, StatusBadge } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { PAYMENT_METHOD, PAYMENT_STATUS } from '../lib/labels'
import { stornoPayment } from '../lib/operations'
import { paymentLines, printReceipt } from '../lib/receipt'
import { run } from '../lib/run'
import { formatCurrency, formatDate, formatDateTime } from '../lib/utils'

export function PaymentDetail() {
  const { id = '' } = useParams()
  const data = useData()
  const { canEdit } = useUser()
  const confirm = useConfirm()
  const payment = data.payments.find((p) => p.id === id)
  if (!payment) return <NotFoundCard back="/payments" title="Плащането не е намерено" />
  const apartment = data.apartments.find((a) => a.id === payment.apartmentId)

  const storno = async () => {
    const reason = await confirm({ title: `Сторниране на ${payment.number}?`, description: `${formatCurrency(payment.amount)} излизат от касата и платените задължения стават отново дължими. Плащането остава в историята.`, reasonLabel: 'Причина', confirmLabel: 'Сторнирай', destructive: true })
    if (reason !== undefined) run((tx) => stornoPayment(tx, id, reason), 'Плащането е сторнирано')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Плащане ${payment.number}`}
        back="/payments"
        badge={<StatusBadge status={PAYMENT_STATUS[payment.status]} />}
        actions={<>
          <Button variant="outline" onClick={() => printReceipt(data, payment)}><Printer /> Разписка</Button>
          {canEdit('payments') && payment.status === 'completed' && <Button variant="outline" onClick={storno}><Undo2 /> Сторнирай</Button>}
        </>}
      />
      {payment.status === 'storno' && <p className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">Сторнирано на {formatDateTime(payment.stornoAt)}. Причина: {payment.stornoReason}</p>}
      <Card><CardContent className="pt-4 sm:pt-6"><DetailList items={[
        ['Сума', formatCurrency(payment.amount)],
        ['Апартамент', apartment && <Link key="a" to={`/apartments/${apartment.id}`} className="text-primary hover:underline">{apartment.number}</Link>],
        ['Платец', payment.payerName], ['Дата', formatDate(payment.paymentDate)], ['Начин', PAYMENT_METHOD[payment.paymentMethod]],
        ['Постъпило в', data.cashAccounts.find((a) => a.id === payment.cashAccountId)?.name], ['Основание', payment.reference], ['Приел', payment.receivedBy],
      ]} /></CardContent></Card>
      <Card>
        <CardHeader><CardTitle>{payment.status === 'storno' ? 'Покривало е' : 'Покрива'}</CardTitle></CardHeader>
        <CardContent><ul className="divide-y text-sm">
          {paymentLines(data, payment).map((line) => <li key={line.label} className="flex justify-between gap-4 py-2"><span>{line.label}</span><span className="font-medium tabular-nums">{formatCurrency(line.amount)}</span></li>)}
        </ul></CardContent>
      </Card>
    </div>
  )
}
