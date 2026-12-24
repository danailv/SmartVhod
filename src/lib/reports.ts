import type { AppState } from '../types/entities'
import { EXPENSE_CATEGORY, PAYMENT_METHOD } from './labels'
import { apartmentOwnerNames, cashFlow, transactionSign, type Ledger } from './selectors'
import { byNumber, endOfPeriod, formatDate, formatPercent, formatPeriod, sum } from './utils'

/** Numbers in the rows are cents. The same rows feed the screen, the CSV file and the printout. */
export interface Report {
  title: string
  note?: string
  header: string[]
  rows: (string | number)[][]
  total?: (string | number)[]
}

export interface ReportInput {
  data: AppState & { ledger: Ledger }
  buildingId: string
  from: string
  to: string
}

const inRange = (date: string, { from, to }: ReportInput) => date.slice(0, 10) >= from && date.slice(0, 10) <= to
const inBuilding = (row: { buildingId: string }, { buildingId }: ReportInput) => !buildingId || row.buildingId === buildingId

export function monthlyReport(input: ReportInput): Report {
  const transactions = input.data.transactions.filter((t) => inBuilding(t, input) && inRange(t.date, input))
  const periods = [...new Set(transactions.map((t) => t.date.slice(0, 7)))].sort()
  const flow = cashFlow(transactions)
  return {
    title: 'Приходи и разходи по месеци',
    note: 'Прехвърлянията между каси не се броят. Сторнираните суми са извадени.',
    header: ['Месец', 'Приходи', 'Разходи', 'Резултат'],
    rows: periods.map((p) => {
      const month = cashFlow(transactions, `${p}-01`, endOfPeriod(p))
      return [formatPeriod(p), month.income, month.expenses, month.net]
    }),
    total: ['Общо', flow.income, flow.expenses, flow.net],
  }
}

export function expenseReport(input: ReportInput): Report {
  const expenses = new Map(input.data.expenses.map((e) => [e.id, e]))
  const totals = new Map<string, number>()
  for (const t of input.data.transactions) {
    const expense = t.expenseId ? expenses.get(t.expenseId) : undefined
    if (!expense || !inBuilding(t, input) || !inRange(t.date, input)) continue
    const label = EXPENSE_CATEGORY[expense.category]
    totals.set(label, (totals.get(label) ?? 0) - t.amount * transactionSign(t))
  }
  const rows = [...totals].filter(([, amount]) => amount !== 0).sort((a, b) => b[1] - a[1])
  const total = sum(rows, (r) => r[1])
  return {
    title: 'Платени разходи по видове',
    header: ['Вид', 'Сума', 'Дял'],
    rows: rows.map(([label, amount]) => [label, amount, formatPercent((amount / total) * 100, 1)]),
    total: ['Общо', total, ''],
  }
}

export function debtReport(input: ReportInput): Report {
  const { ledger } = input.data
  const rows = input.data.apartments.filter((a) => inBuilding(a, input) && (ledger.debtByApartment.get(a.id) ?? 0) > 0).sort(byNumber)
    .map((a) => ({ a, debt: ledger.debtByApartment.get(a.id) ?? 0, overdue: ledger.overdueByApartment.get(a.id) ?? 0 }))
    .sort((x, y) => y.overdue - x.overdue || y.debt - x.debt)
  return {
    title: 'Неплатени задължения към днес',
    header: ['Апартамент', 'Сграда', 'Собственик', 'Просрочени', 'Всичко дължимо'],
    rows: rows.map(({ a, debt, overdue }) => [a.number, input.data.buildings.find((b) => b.id === a.buildingId)?.name ?? '', apartmentOwnerNames(input.data, a.id), overdue, debt]),
    total: ['Общо', '', '', sum(rows, (r) => r.overdue), sum(rows, (r) => r.debt)],
  }
}

export function collectionReport(input: ReportInput): Report {
  const { data } = input
  const assessments = new Map(data.assessments.filter((a) => a.status === 'published' && inBuilding(a, input) && a.period >= input.from.slice(0, 7) && a.period <= input.to.slice(0, 7)).map((a) => [a.id, a]))
  const rows = data.feeTypes.flatMap((fee) => {
    const items = data.assessmentItems.filter((i) => assessments.get(i.assessmentId)?.feeTypeId === fee.id)
    const charged = sum(items, (i) => i.amount)
    return charged ? [{ name: fee.name, charged, paid: sum(items, (i) => data.ledger.paidByItem.get(i.id) ?? 0) }] : []
  })
  const charged = sum(rows, (r) => r.charged)
  const paid = sum(rows, (r) => r.paid)
  const rate = (p: number, c: number) => (c ? formatPercent((p / c) * 100, 1) : '—')
  return {
    title: 'Събираемост по такси',
    note: 'Начисленията за избраните месеци и колко от тях е платено досега.',
    header: ['Такса', 'Начислено', 'Платено', 'Остава', 'Събираемост'],
    rows: rows.map((r) => [r.name, r.charged, r.paid, r.charged - r.paid, rate(r.paid, r.charged)]),
    total: ['Общо', charged, paid, charged - paid, rate(paid, charged)],
  }
}

export function accountReport(input: ReportInput): Report {
  const rows = input.data.cashAccounts.filter((a) => inBuilding(a, input)).map((account) => {
    const own = input.data.transactions.filter((t) => t.cashAccountId === account.id)
    const signed = (list: typeof own) => sum(list, (t) => t.amount * transactionSign(t))
    const opening = account.initialBalance + signed(own.filter((t) => t.date.slice(0, 10) < input.from))
    const period = own.filter((t) => inRange(t.date, input))
    const incoming = signed(period.filter((t) => t.amount * transactionSign(t) > 0))
    const outgoing = 0 - signed(period.filter((t) => t.amount * transactionSign(t) < 0))
    return [account.name, opening, incoming, outgoing, opening + incoming - outgoing] as const
  })
  const column = (index: 1 | 2 | 3 | 4) => sum(rows, (r) => r[index])
  return {
    title: 'Наличност по каси и сметки',
    note: 'Тук влизат и прехвърлянията между касите.',
    header: ['Каса', 'В началото', 'Постъпили', 'Излезли', 'В края'],
    rows: rows.map((r) => [...r]),
    total: ['Общо', column(1), column(2), column(3), column(4)],
  }
}

export function paymentReport(input: ReportInput): Report {
  const payments = input.data.payments.filter((p) => p.status === 'completed' && inBuilding(p, input) && inRange(p.paymentDate, input)).sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.number.localeCompare(b.number))
  return {
    title: 'Получени плащания',
    header: ['Дата', 'Номер', 'Апартамент', 'Платец', 'Начин', 'Сума'],
    rows: payments.map((p) => [formatDate(p.paymentDate), p.number, input.data.apartments.find((a) => a.id === p.apartmentId)?.number ?? '', p.payerName, PAYMENT_METHOD[p.paymentMethod], p.amount]),
    total: ['Общо', '', '', '', '', sum(payments, (p) => p.amount)],
  }
}

export function fundReport(input: ReportInput): Report {
  const rows = input.data.targetFunds.filter((f) => inBuilding(f, input)).map((f) => ({ f, raised: input.data.ledger.raisedByFund.get(f.id) ?? 0 }))
  return {
    title: 'Целеви фондове към днес',
    header: ['Фонд', 'Необходими', 'Събрани', 'Остават', 'Изпълнение'],
    rows: rows.map(({ f, raised }) => [f.name, f.targetAmount, raised, Math.max(0, f.targetAmount - raised), formatPercent((raised / f.targetAmount) * 100, 1)]),
  }
}

export const REPORTS = { monthly: monthlyReport, expenses: expenseReport, debts: debtReport, collection: collectionReport, accounts: accountReport, payments: paymentReport, funds: fundReport }
