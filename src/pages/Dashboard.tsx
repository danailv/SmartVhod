import { Link } from 'react-router-dom'
import { AlertTriangle, Banknote, Calendar, CalendarCheck, CreditCard, MessageSquareWarning, Percent, PiggyBank, Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, PageHeader, StatCard, StatusBadge } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useData, useUser, useWaitingFees } from '../contexts/AuthContext'
import { EXPENSE_STATUS, MEETING_STATUS } from '../lib/labels'
import { cashFlow, itemDue } from '../lib/selectors'
import { currentPeriod, endOfPeriod, formatCurrency, formatDate, formatDateTime, formatMonth, formatPercent, formatPeriod, lastPeriods, sum } from '../lib/utils'

export function Dashboard() {
  const data = useData()
  const { user, canEdit, canView } = useUser()
  const { ledger } = data
  const waitingFees = useWaitingFees()

  const accountsTotal = (types: string[]) => sum(data.cashAccounts.filter((a) => types.includes(a.type)), (a) => ledger.balanceByAccount.get(a.id) ?? 0)
  const cash = accountsTotal(['cash'])
  const bank = accountsTotal(['bank'])
  const funds = accountsTotal(['maintenance_fund', 'repair_fund', 'target_fund'])

  const period = currentPeriod()
  const month = cashFlow(data.transactions, `${period}-01`, endOfPeriod(period))
  const debt = sum(data.apartments, (a) => ledger.debtByApartment.get(a.id) ?? 0)
  const overdueApartments = data.apartments.filter((a) => (ledger.overdueByApartment.get(a.id) ?? 0) > 0)
  const active = new Set(data.assessments.filter((a) => a.status === 'published').map((a) => a.id))
  const items = data.assessmentItems.filter((i) => active.has(i.assessmentId))
  const charged = sum(items, (i) => i.amount)
  const collected = charged - sum(items, (i) => itemDue(ledger, i))

  const chart = lastPeriods(6).map((p) => {
    const flow = cashFlow(data.transactions, `${p}-01`, endOfPeriod(p))
    return { month: formatMonth(p), Приходи: flow.income / 100, Разходи: flow.expenses / 100 }
  })

  const meetings = data.meetings.filter((m) => m.status === 'published' || m.status === 'in_progress').sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)).slice(0, 4)
  const complaints = data.complaints.filter((c) => c.status === 'open' || c.status === 'in_progress')
  const payments = [...data.payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.number.localeCompare(a.number)).slice(0, 5)
  const pendingExpenses = data.expenses.filter((e) => e.status === 'pending').sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9')).slice(0, 5)
  const apartmentNumber = (id: string) => data.apartments.find((a) => a.id === id)?.number ?? '—'

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Здравейте, ${user.name.split(' ')[0]}`}
        description={data.buildings.map((b) => b.name).join(', ') || 'Още няма добавени сгради'}
        actions={canEdit('payments') && (
          <>
            <Button variant="outline" asChild><Link to="/expenses/new"><Plus /> Разход</Link></Button>
            <Button asChild><Link to="/payments/new"><Plus /> Плащане</Link></Button>
          </>
        )}
      />

      {waitingFees.length > 0 && (
        <Card><CardContent className="flex flex-col gap-3 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:pt-6">
          <p className="flex items-start gap-3">
            <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span><span className="font-medium">Таксите за {formatPeriod(period)} чакат начисляване</span><span className="block text-muted-foreground">{waitingFees.map((f) => f.feeType.name).join(', ')}: общо {formatCurrency(sum(waitingFees, (f) => f.total))}</span></span>
          </p>
          <Button className="shrink-0" asChild><Link to="/assessments/month">Прегледай и начисли</Link></Button>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Обща наличност" value={formatCurrency(cash + bank + funds)} icon={Banknote} to="/accounts" />
        <StatCard label="Каса в брой" value={formatCurrency(cash)} icon={Wallet} to="/accounts" />
        <StatCard label="Банка" value={formatCurrency(bank)} icon={CreditCard} to="/accounts" />
        <StatCard label="Фондове" value={formatCurrency(funds)} icon={PiggyBank} to="/funds" />
        <StatCard label="Приходи този месец" value={formatCurrency(month.income)} hint={formatPeriod(period)} icon={TrendingUp} to="/reports" />
        <StatCard label="Разходи този месец" value={formatCurrency(month.expenses)} hint={formatPeriod(period)} icon={TrendingDown} to="/reports" />
        <StatCard label="Неплатени задължения" value={formatCurrency(debt)} hint={`${overdueApartments.length} апартамента с просрочие`} icon={AlertTriangle} tone={overdueApartments.length ? 'bad' : undefined} to="/apartments?balance=overdue" />
        <StatCard label="Събираемост" value={charged ? formatPercent((collected / charged) * 100, 1) : '—'} hint="От всички начисления" icon={Percent} to="/assessments" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader><CardTitle>Приходи и разходи, последните 6 месеца (€)</CardTitle></CardHeader>
          <CardContent>
            <div className="h-72 text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: -10 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)' }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)' }} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value) * 100)} cursor={{ fill: 'var(--muted)' }} contentStyle={{ background: 'var(--popover)', borderColor: 'var(--border)', borderRadius: 6 }} />
                  <Legend />
                  <Bar dataKey="Приходи" fill="var(--success)" isAnimationActive={false} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Разходи" fill="var(--warning)" isAnimationActive={false} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {canView('meetings') && (
          <ListCard title="Предстоящи събрания" to="/meetings" empty="Няма обявени събрания" count={meetings.length} icon={Calendar}>
            {meetings.map((m) => (
              <Row key={m.id} to={`/meetings/${m.id}`} title={m.title} detail={formatDateTime(m.scheduledAt)} end={<StatusBadge status={MEETING_STATUS[m.status]} />} />
            ))}
          </ListCard>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ListCard title="Последни плащания" to="/payments" empty="Още няма плащания" count={payments.length} icon={CreditCard}>
          {payments.map((p) => (
            <Row key={p.id} to={`/payments/${p.id}`} title={`Ап. ${apartmentNumber(p.apartmentId)}, ${p.payerName}`} detail={formatDate(p.paymentDate)} end={<span className="font-medium tabular-nums">{formatCurrency(p.amount)}</span>} />
          ))}
        </ListCard>
        <ListCard title="Разходи за плащане" to="/expenses?status=pending" empty="Няма неплатени разходи" count={pendingExpenses.length} icon={Wallet}>
          {pendingExpenses.map((e) => (
            <Row key={e.id} to={`/expenses/${e.id}`} title={e.description} detail={`Срок: ${formatDate(e.dueDate)}`} end={<span className="text-right font-medium tabular-nums">{formatCurrency(e.totalAmount)}<span className="sr-only">, {EXPENSE_STATUS.pending.label}</span></span>} />
          ))}
        </ListCard>
        {canView('complaints') && (
          <ListCard title="Отворени сигнали" to="/complaints" empty="Няма отворени сигнали" count={complaints.length} icon={MessageSquareWarning}>
            {complaints.slice(0, 5).map((c) => <Row key={c.id} to={`/complaints#${c.id}`} title={c.title} detail={`${c.reporterName}, ${formatDate(c.createdAt)}`} />)}
          </ListCard>
        )}
      </div>
    </div>
  )
}

function ListCard({ title, to, empty, count, icon, children }: { title: string; to: string; empty: string; count: number; icon: typeof Calendar; children: React.ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle>{title}</CardTitle>
        <Link to={to} className="text-sm text-primary hover:underline">Всички</Link>
      </CardHeader>
      <CardContent>{count ? <ul className="-my-2 divide-y">{children}</ul> : <EmptyState title={empty} icon={icon} />}</CardContent>
    </Card>
  )
}

function Row({ to, title, detail, end }: { to: string; title: string; detail: string; end?: React.ReactNode }) {
  return (
    <li>
      <Link to={to} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-primary">
        <span className="min-w-0"><span className="block truncate font-medium">{title}</span><span className="text-xs text-muted-foreground">{detail}</span></span>
        {end}
      </Link>
    </li>
  )
}
