import { Link, useParams } from 'react-router-dom'
import { Ban, Check, Pencil, Repeat } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { DetailList, NotFoundCard, PageHeader, StatusBadge } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useData, useUser } from '../contexts/AuthContext'
import { EXPENSE_CATEGORY, EXPENSE_STATUS } from '../lib/labels'
import { firstRepeat } from '../lib/operations'
import { run } from '../lib/run'
import { currentPeriod, formatCurrency, formatDate, formatPeriod } from '../lib/utils'

export function ExpenseDetail() {
  const { id = '' } = useParams()
  const data = useData()
  const { canEdit } = useUser()
  const confirm = useConfirm()
  const expense = data.expenses.find((e) => e.id === id)
  if (!expense) return <NotFoundCard back="/expenses" title="Разходът не е намерен" />
  const account = data.cashAccounts.find((a) => a.id === expense.cashAccountId)
  const editable = canEdit('expenses')
  const isMonthly = data.recurringExpenses.some((r) => r.id === expense.recurringId)

  const pay = async () => {
    const answer = await confirm({ title: `Плащане на ${formatCurrency(expense.totalAmount)}?`, description: `Сумата ще бъде извадена от „${account?.name}“. Наличност: ${formatCurrency(data.ledger.balanceByAccount.get(expense.cashAccountId) ?? 0)}.`, confirmLabel: 'Плати' })
    if (answer !== undefined) await run('payExpense', [id], 'Разходът е платен')
  }
  const repeat = async () => {
    const first = firstRepeat(expense)
    const answer = await confirm({
      title: 'Да се повтаря ли всеки месец?', confirmLabel: 'Повтаряй',
      description: `На 1-во число всеки месец ще се добавя неплатен разход за ${formatCurrency(expense.totalAmount)}. ${first === currentPeriod() ? `Разходът за ${formatPeriod(first)} ще бъде добавен веднага.` : `Първият ще бъде за ${formatPeriod(first)}.`}`,
    })
    if (answer !== undefined) await run('repeatExpense', [id], 'Разходът ще се добавя всеки месец')
  }
  const cancel = async () => {
    const reason = await confirm({ title: `Анулиране на ${expense.number}?`, description: expense.status === 'paid' ? `${formatCurrency(expense.totalAmount)} се връщат в „${account?.name}“.` : undefined, reasonLabel: 'Причина', confirmLabel: 'Анулирай', destructive: true })
    if (reason !== undefined) await run('cancelExpense', [id, reason], 'Разходът е анулиран')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={expense.description}
        description={expense.number}
        back="/expenses"
        badge={<StatusBadge status={EXPENSE_STATUS[expense.status]} />}
        actions={editable && expense.status !== 'cancelled' && <>
          {expense.status === 'pending' && <Button onClick={pay}><Check /> Плати</Button>}
          {expense.status === 'pending' && <Button variant="outline" asChild><Link to={`/expenses/${id}/edit`}><Pencil /> Редакция</Link></Button>}
          {!isMonthly && <Button variant="outline" onClick={repeat}><Repeat /> Повтаряй всеки месец</Button>}
          <Button variant="outline" onClick={cancel}><Ban /> Анулирай</Button>
        </>}
      />
      {expense.status === 'cancelled' && <p className="rounded-md bg-muted p-4 text-sm">Анулиран. Причина: {expense.cancelReason}</p>}
      <Card><CardContent className="pt-4 sm:pt-6"><DetailList items={[
        ['Обща сума', formatCurrency(expense.totalAmount)], ['Без ДДС', formatCurrency(expense.amount)], ['ДДС', formatCurrency(expense.vatAmount)],
        ['Вид', EXPENSE_CATEGORY[expense.category]], ['Доставчик', data.suppliers.find((s) => s.id === expense.supplierId)?.name], ['Фактура №', expense.invoiceNumber],
        ['Дата', formatDate(expense.date)], ['Срок за плащане', formatDate(expense.dueDate)], ['Платен на', formatDate(expense.paidAt)],
        ['Сграда', data.buildings.find((b) => b.id === expense.buildingId)?.name], ['Плаща се от', account?.name], ['Повтаря се', isMonthly ? 'Всеки месец' : 'Не'],
      ]} /></CardContent></Card>
    </div>
  )
}
