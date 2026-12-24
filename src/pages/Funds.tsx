import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, PiggyBank, Plus } from 'lucide-react'
import { z } from 'zod'
import { useBuildingOptions } from '../components/common/filters'
import { FormCheckbox, FormDialog, FormInput, FormSelect, FormTextarea } from '../components/common/form'
import { EmptyState, PageHeader } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Progress } from '../components/ui/progress'
import { useData, useUser } from '../contexts/AuthContext'
import { contributeToFund, saveFund } from '../lib/operations'
import { run } from '../lib/run'
import { formatCurrency, formatDate, formatPercent } from '../lib/utils'
import { choice, euros, money, optionalDate, optionalMoney, optionalText, text } from '../lib/validation'
import type { TargetFund } from '../types/entities'

type Open = { kind: 'edit'; fund?: TargetFund } | { kind: 'contribute'; fund: TargetFund }

export function Funds() {
  const { targetFunds, transactions, buildings, cashAccounts, ledger } = useData()
  const { canEdit } = useUser()
  const editable = canEdit('funds')
  const [open, setOpen] = useState<Open>()

  return (
    <div className="space-y-6">
      <PageHeader title="Целеви фондове" description="Пари, които сградата събира за конкретна цел." actions={editable && <Button onClick={() => setOpen({ kind: 'edit' })}><Plus /> Нов фонд</Button>} />
      {targetFunds.length === 0 && <Card><EmptyState icon={PiggyBank} title="Още няма целеви фондове." /></Card>}
      <div className="grid gap-4 lg:grid-cols-2">
        {targetFunds.map((fund) => {
          const raised = ledger.raisedByFund.get(fund.id) ?? 0
          const percent = (raised / fund.targetAmount) * 100
          const recent = transactions.filter((t) => t.targetFundId === fund.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
          return (
            <Card key={fund.id}>
              <CardContent className="space-y-4 pt-4 sm:pt-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold">{fund.name}</h2>
                    <p className="text-sm text-muted-foreground">{buildings.find((b) => b.id === fund.buildingId)?.name}{fund.targetDate && `, до ${formatDate(fund.targetDate)}`}</p>
                  </div>
                  <Badge variant={!fund.isActive ? 'secondary' : percent >= 100 ? 'success' : 'info'}>{!fund.isActive ? 'Приключен' : percent >= 100 ? 'Събран' : 'Набира се'}</Badge>
                </div>
                {fund.description && <p className="text-sm">{fund.description}</p>}
                <div>
                  <div className="mb-2 flex justify-between text-sm"><span className="font-semibold tabular-nums">{formatCurrency(raised)}</span><span className="text-muted-foreground">от {formatCurrency(fund.targetAmount)}, {formatPercent(percent, 0)}</span></div>
                  <Progress value={Math.min(100, Math.max(0, percent))} aria-label={`Събрани ${formatPercent(percent, 0)}`} />
                </div>
                <p className="text-xs text-muted-foreground">Парите са в „{cashAccounts.find((a) => a.id === fund.cashAccountId)?.name}“.</p>
                {recent.length > 0 && <ul className="divide-y border-t text-sm">{recent.map((t) => <li key={t.id} className="flex justify-between py-1.5"><span className="text-muted-foreground">{formatDate(t.date)}</span><span className="tabular-nums">+{formatCurrency(t.amount)}</span></li>)}</ul>}
                {editable && (
                  <div className="flex gap-2">
                    {fund.isActive && <Button size="sm" onClick={() => setOpen({ kind: 'contribute', fund })}><Plus /> Внеси</Button>}
                    <Button size="sm" variant="outline" onClick={() => setOpen({ kind: 'edit', fund })}><Pencil /> Редакция</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
      {open?.kind === 'edit' && <FundDialog fund={open.fund} onClose={() => setOpen(undefined)} />}
      {open?.kind === 'contribute' && <ContributeDialog fund={open.fund} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

const fundSchema = z.object({
  buildingId: choice('Изберете сграда'),
  name: text('Въведете име'),
  description: optionalText,
  targetAmount: money,
  initialAmount: optionalMoney,
  targetDate: optionalDate,
  cashAccountId: choice('Изберете сметка'),
  isActive: z.boolean(),
})

function FundDialog({ fund, onClose }: { fund?: TargetFund; onClose: () => void }) {
  const { cashAccounts } = useData()
  const buildingOptions = useBuildingOptions()
  const form = useForm({
    resolver: zodResolver(fundSchema),
    defaultValues: {
      buildingId: fund?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''), name: fund?.name ?? '', description: fund?.description ?? '',
      targetAmount: euros(fund?.targetAmount) as unknown, initialAmount: euros(fund?.initialAmount ?? 0) as unknown, targetDate: fund?.targetDate ?? '',
      cashAccountId: fund?.cashAccountId ?? '', isActive: fund?.isActive ?? true,
    },
  })
  const buildingId = useWatch({ control: form.control, name: 'buildingId' })
  return (
    <FormDialog form={form} title={fund ? 'Редакция на фонд' : 'Нов целеви фонд'} onClose={onClose}
      onSubmit={(values) => { if (run((tx) => saveFund(tx, values, fund?.id), 'Фондът е записан').ok) onClose() }}>
      <FormInput name="name" label="Име" placeholder="напр. Ремонт на покрива" />
      <FormSelect name="buildingId" label="Сграда" disabled={!!fund} options={buildingOptions} onChange={() => form.setValue('cashAccountId', '')} />
      <FormInput name="targetAmount" label="Необходима сума (€)" type="number" step="0.01" min={0} />
      <FormInput name="initialAmount" label="Вече събрани преди въвеждането (€)" type="number" step="0.01" min={0} />
      <FormInput name="targetDate" label="Срок (по избор)" type="date" />
      <FormSelect name="cashAccountId" label="Парите се пазят в" disabled={!buildingId} options={cashAccounts.filter((a) => a.buildingId === buildingId && a.isActive).map((a) => ({ value: a.id, label: a.name }))} />
      <FormTextarea name="description" label="Описание (по избор)" rows={2} />
      {fund && <FormCheckbox name="isActive" label="Фондът още се набира" />}
    </FormDialog>
  )
}

const contributeSchema = z.object({ fromId: choice('Изберете откъде'), amount: money })

function ContributeDialog({ fund, onClose }: { fund: TargetFund; onClose: () => void }) {
  const { cashAccounts, ledger } = useData()
  const form = useForm({ resolver: zodResolver(contributeSchema), defaultValues: { fromId: '', amount: '' as unknown } })
  return (
    <FormDialog form={form} title={`Вноска във „${fund.name}“`} submitLabel="Внеси" onClose={onClose}
      onSubmit={(values) => { if (run((tx) => contributeToFund(tx, fund.id, values.fromId, values.amount), 'Вноската е записана').ok) onClose() }}>
      <FormSelect name="fromId" label="От" options={cashAccounts.filter((a) => a.buildingId === fund.buildingId && a.isActive && a.id !== fund.cashAccountId).map((a) => ({ value: a.id, label: `${a.name} (${formatCurrency(ledger.balanceByAccount.get(a.id) ?? 0)})` }))} />
      <FormInput name="amount" label="Сума (€)" type="number" step="0.01" min={0} />
    </FormDialog>
  )
}
