import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeftRight, Calculator, Download, Pencil, Plus } from 'lucide-react'
import { z } from 'zod'
import { FilterSelect, useBuildingOptions } from '../components/common/filters'
import { FormCheckbox, FormDialog, FormInput, FormSelect } from '../components/common/form'
import { EmptyState, PageHeader, SearchInput, Toolbar, usePagination } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { ACCOUNT_TYPE, TRANSACTION_TYPE, optionsOf } from '../lib/labels'
import { reconcileAccount, saveAccount, transfer } from '../lib/operations'
import { run } from '../lib/run'
import { transactionSign } from '../lib/selectors'
import { cn, formatCurrency, formatDate, matches, today } from '../lib/utils'
import { choice, euros, money, optionalMoney, optionalText, text } from '../lib/validation'
import type { CashAccount } from '../types/entities'

type Open = { kind: 'edit'; account?: CashAccount } | { kind: 'transfer' } | { kind: 'count'; account: CashAccount }

export function Accounts() {
  const data = useData()
  const { cashAccounts, transactions, buildings, ledger } = data
  const { canEdit } = useUser()
  const editable = canEdit('accounts')
  const [open, setOpen] = useState<Open>()
  const [accountId, setAccountId] = useState('')
  const [type, setType] = useState('')
  const [query, setQuery] = useState('')
  const accountName = (id: string) => cashAccounts.find((a) => a.id === id)?.name ?? '—'
  const rows = transactions
    .filter((t) => (!accountId || t.cashAccountId === accountId) && (!type || t.type === type) && matches(query, t.description))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const page = usePagination(rows)
  const close = () => setOpen(undefined)

  return (
    <div className="space-y-6">
      <PageHeader title="Каси и сметки" actions={editable && <>
        <Button variant="outline" disabled={cashAccounts.length < 2} onClick={() => setOpen({ kind: 'transfer' })}><ArrowLeftRight /> Прехвърляне</Button>
        <Button onClick={() => setOpen({ kind: 'edit' })}><Plus /> Нова каса или сметка</Button>
      </>} />
      {cashAccounts.length === 0 && <Card><EmptyState title="Още няма каси и сметки." /></Card>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cashAccounts.map((account) => (
          <Card key={account.id} className={cn(!account.isActive && 'opacity-70')}>
            <CardContent className="space-y-3 pt-4 sm:pt-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-medium">{account.name}</h2>
                  <p className="text-xs text-muted-foreground">{ACCOUNT_TYPE[account.type]}, {buildings.find((b) => b.id === account.buildingId)?.name}</p>
                </div>
                {!account.isActive && <Badge variant="secondary">Неактивна</Badge>}
              </div>
              <p className="text-2xl font-semibold tabular-nums">{formatCurrency(ledger.balanceByAccount.get(account.id) ?? 0)}</p>
              {account.iban && <p className="break-all font-mono text-xs text-muted-foreground">{account.iban}{account.bankName && `, ${account.bankName}`}</p>}
              {editable && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setOpen({ kind: 'count', account })}><Calculator /> Ревизия</Button>
                  <Button variant="outline" size="sm" onClick={() => setOpen({ kind: 'edit', account })}><Pencil /> Редакция</Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Движения</CardTitle>
            <Button variant="outline" size="sm" disabled={!rows.length} onClick={() => downloadCsv(`dvizhenia-${today()}`, ['Дата', 'Каса', 'Вид', 'Описание', 'Сума €'],
              rows.map((t) => [formatDate(t.date), accountName(t.cashAccountId), TRANSACTION_TYPE[t.type], t.description, (t.amount * transactionSign(t)) / 100]))}><Download /> Експорт</Button>
          </div>
          <Toolbar>
            <SearchInput value={query} onChange={setQuery} placeholder="Описание" />
            <FilterSelect label="Каса" all="Всички каси" options={cashAccounts.map((a) => ({ value: a.id, label: a.name }))} value={accountId} onChange={setAccountId} />
            <FilterSelect label="Вид" all="Всички видове" options={optionsOf(TRANSACTION_TYPE)} value={type} onChange={setType} />
          </Toolbar>
        </CardHeader>
        {rows.length === 0 ? <EmptyState title="Няма движения, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Дата</TableHead><TableHead>Каса</TableHead><TableHead>Описание</TableHead><TableHead className="text-right">Сума</TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map((t) => {
                const signed = t.amount * transactionSign(t)
                const link = t.paymentId ? `/payments/${t.paymentId}` : t.expenseId ? `/expenses/${t.expenseId}` : undefined
                return (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(t.date)}</TableCell><TableCell>{accountName(t.cashAccountId)}</TableCell>
                    <TableCell>{link ? <Link to={link} className="text-primary hover:underline">{t.description}</Link> : t.description}<span className="block text-xs text-muted-foreground">{TRANSACTION_TYPE[t.type]}</span></TableCell>
                    <TableCell className={cn('whitespace-nowrap text-right font-medium tabular-nums', signed < 0 ? 'text-destructive' : 'text-success')}>{signed > 0 && '+'}{formatCurrency(signed)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        {page.pager}
      </Card>

      {open?.kind === 'edit' && <AccountDialog account={open.account} onClose={close} />}
      {open?.kind === 'transfer' && <TransferDialog onClose={close} />}
      {open?.kind === 'count' && <CountDialog account={open.account} onClose={close} />}
    </div>
  )
}

const accountSchema = z.object({
  buildingId: choice('Изберете сграда'),
  name: text('Въведете име'),
  type: z.enum(['cash', 'bank', 'maintenance_fund', 'repair_fund', 'target_fund']),
  iban: z.string().transform((v) => v.replace(/\s/g, '').toUpperCase() || undefined)
    .refine((v) => !v || /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v), 'Невалиден IBAN'),
  bankName: optionalText,
  initialBalance: optionalMoney,
  isActive: z.boolean(),
})

function AccountDialog({ account, onClose }: { account?: CashAccount; onClose: () => void }) {
  const { transactions } = useData()
  const buildingOptions = useBuildingOptions()
  const used = transactions.some((t) => t.cashAccountId === account?.id)
  const form = useForm({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      buildingId: account?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''), name: account?.name ?? '', type: account?.type ?? 'cash',
      iban: account?.iban ?? '', bankName: account?.bankName ?? '', initialBalance: euros(account?.initialBalance ?? 0) as unknown, isActive: account?.isActive ?? true,
    },
  })
  const type = useWatch({ control: form.control, name: 'type' })
  return (
    <FormDialog form={form} title={account ? 'Редакция' : 'Нова каса или сметка'} onClose={onClose}
      onSubmit={(values) => { if (run((tx) => saveAccount(tx, values, account?.id), 'Записано').ok) onClose() }}>
      <FormSelect name="buildingId" label="Сграда" options={buildingOptions} disabled={used} />
      <FormInput name="name" label="Име" placeholder="напр. Каса в брой" />
      <FormSelect name="type" label="Вид" options={optionsOf(ACCOUNT_TYPE)} />
      {type !== 'cash' && <><FormInput name="iban" label="IBAN (по избор)" /><FormInput name="bankName" label="Банка (по избор)" /></>}
      <FormInput name="initialBalance" label="Начално салдо (€)" type="number" step="0.01" min={0} disabled={used} hint={used ? 'Не се променя след първото движение. При разлика направете ревизия.' : undefined} />
      <FormCheckbox name="isActive" label="Активна" />
    </FormDialog>
  )
}

const transferSchema = z.object({ fromId: choice('Изберете откъде'), toId: choice('Изберете накъде'), amount: money, description: optionalText })

function TransferDialog({ onClose }: { onClose: () => void }) {
  const { cashAccounts, ledger } = useData()
  const form = useForm({ resolver: zodResolver(transferSchema), defaultValues: { fromId: '', toId: '', amount: '' as unknown, description: '' } })
  const fromId = useWatch({ control: form.control, name: 'fromId' })
  const from = cashAccounts.find((a) => a.id === fromId)
  const label = (a: CashAccount) => ({ value: a.id, label: `${a.name} (${formatCurrency(ledger.balanceByAccount.get(a.id) ?? 0)})` })
  const active = cashAccounts.filter((a) => a.isActive)
  return (
    <FormDialog form={form} title="Прехвърляне" description="Между каси и сметки на една сграда. Не се брои за приход или разход." submitLabel="Прехвърли" onClose={onClose}
      onSubmit={(values) => { if (run((tx) => transfer(tx, values), 'Сумата е прехвърлена').ok) onClose() }}>
      <FormSelect name="fromId" label="От" options={active.map(label)} onChange={() => form.setValue('toId', '')} />
      <FormSelect name="toId" label="Към" disabled={!from} options={active.filter((a) => a.buildingId === from?.buildingId && a.id !== fromId).map(label)} />
      <FormInput name="amount" label="Сума (€)" type="number" step="0.01" min={0} />
      <FormInput name="description" label="Основание (по избор)" />
    </FormDialog>
  )
}

const countSchema = z.object({ counted: z.string().min(1, 'Въведете преброената сума').transform((v): unknown => v).pipe(optionalMoney), reason: z.string() })

function CountDialog({ account, onClose }: { account: CashAccount; onClose: () => void }) {
  const recorded = useData().ledger.balanceByAccount.get(account.id) ?? 0
  const form = useForm({ resolver: zodResolver(countSchema), defaultValues: { counted: '', reason: '' } })
  const counted = useWatch({ control: form.control, name: 'counted' })
  const difference = counted === '' ? 0 : Math.round(Number(counted) * 100) - recorded
  return (
    <FormDialog form={form} title={`Ревизия на „${account.name}“`} description={`По записи: ${formatCurrency(recorded)}`} submitLabel="Запиши ревизията" onClose={onClose}
      onSubmit={(values) => { if (run((tx) => reconcileAccount(tx, account.id, values.counted, values.reason), 'Ревизията е записана').ok) onClose() }}>
      <FormInput name="counted" label="Преброена сума (€)" type="number" step="0.01" min={0} />
      {difference !== 0 && (
        <>
          <p className="text-sm">{difference > 0 ? 'Излишък' : 'Липса'}: <strong className={difference > 0 ? 'text-success' : 'text-destructive'}>{formatCurrency(Math.abs(difference))}</strong></p>
          <FormInput name="reason" label="Основание за разликата" />
        </>
      )}
    </FormDialog>
  )
}
