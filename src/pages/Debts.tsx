import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Check, CircleCheck, Copy, DoorOpen, HandCoins, Loader2, MessageSquare, Share2, Wallet } from 'lucide-react'
import { EmptyState, PageHeader, SearchInput, StatCard, Toolbar, usePagination } from '../components/common/page'
import { FilterSelect } from '../components/common/filters'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { Select } from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'
import { useData, useUser } from '../contexts/AuthContext'
import { accountFor, chargeName, getDebts, reminderText, type Debt } from '../lib/debts'
import { PAYMENT_METHOD, optionsOf } from '../lib/labels'
import { run } from '../lib/run'
import { ownerName } from '../lib/selectors'
import { reload } from '../lib/session'
import { formatCurrency, formatDate, matches, sum, today } from '../lib/utils'
import type { PaymentMethod } from '../types/entities'

/** Who owes money. From here a debt is paid or the owner is reminded. */
export function Debts() {
  const data = useData()
  const { canEdit } = useUser()
  const [query, setQuery] = useState('')
  const [only, setOnly] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [open, setOpen] = useState<{ kind: 'pay' | 'remind'; apartmentId: string }>()
  const debts = getDebts(data, data.ledger)
  const { rows, pager } = usePagination(debts.filter((d) => matches(query, d.apartment.number, ...d.owners.map(ownerName)) && (!only || d.overdue > 0)))
  // Someone else may record the payment in the meantime. Then there is nothing left to show.
  const current = debts.find((d) => d.apartment.id === open?.apartmentId)
  const overdue = sum(debts, (d) => d.overdue)
  const close = () => setOpen(undefined)

  return (
    <div className="space-y-6">
      <PageHeader title="Кой дължи" description="Апартаментите с неплатени такси" />
      <div className="grid gap-3 sm:grid-cols-3 lg:gap-4">
        <StatCard label="Общо за събиране" value={formatCurrency(sum(debts, (d) => d.amount))} icon={Wallet} />
        <StatCard label="От тях просрочени" value={formatCurrency(overdue)} icon={AlertTriangle} tone={overdue ? 'bad' : undefined} />
        <StatCard label="Апартаменти със задължения" value={`${debts.length} от ${data.apartments.length}`} icon={DoorOpen} />
      </div>
      {debts.length > 0 && (
        <Toolbar>
          <SearchInput value={query} onChange={setQuery} placeholder="Апартамент или собственик" />
          <FilterSelect label="Срок" all="Всички задължения" options={[{ value: 'overdue', label: 'Само просрочени' }]} value={only} onChange={setOnly} />
        </Toolbar>
      )}
      <Card>
        {rows.length === 0 ? <EmptyState icon={debts.length ? undefined : CircleCheck} title={debts.length ? 'Няма задължения, които отговарят на филтрите.' : 'Всичко е платено.'} /> : (
          <ul className="divide-y">
            {rows.map((debt) => (
              <DebtRow key={debt.apartment.id} debt={debt} actions={canEdit('payments') && <>
                <Button variant="outline" onClick={() => setOpen({ kind: 'remind', apartmentId: debt.apartment.id })} aria-label={`Напомни на ап. ${debt.apartment.number}`}><MessageSquare /> Напомни</Button>
                <Button onClick={() => setOpen({ kind: 'pay', apartmentId: debt.apartment.id })} aria-label={`Плати за ап. ${debt.apartment.number}`}><HandCoins /> Плати</Button>
              </>} />
            ))}
          </ul>
        )}
        {pager}
      </Card>
      {current && open?.kind === 'pay' && <PayDialog debt={current} method={method} onMethod={setMethod} onClose={close} />}
      {current && open?.kind === 'remind' && <RemindDialog debt={current} onClose={close} />}
    </div>
  )
}

function DebtRow({ debt: { apartment, owners, charges, amount, overdue }, actions }: { debt: Debt; actions: React.ReactNode }) {
  const count = charges.length === 1 ? '1 такса' : `${charges.length} такси`
  return (
    <li className="flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <Link to={`/apartments/${apartment.id}`} className="font-medium text-primary hover:underline">Ап. {apartment.number}</Link>
        {owners.map((o) => (
          <p key={o.id} className="break-words">{ownerName(o)}{o.phone && <>, <a href={`tel:${o.phone.replace(/[^\d+]/g, '')}`} className="whitespace-nowrap text-muted-foreground hover:underline">{o.phone}</a></>}</p>
        ))}
      </div>
      <div className="sm:text-right">
        <p className="text-base font-semibold tabular-nums">{formatCurrency(amount)}</p>
        {overdue > 0
          ? <p className="text-xs text-destructive">{count}, {overdue < amount ? `${formatCurrency(overdue)} просрочени` : 'просрочени'} от {formatDate(charges[0]!.assessment.dueDate)}</p>
          : <p className="text-xs text-muted-foreground">{count}, срок {formatDate(charges[0]!.assessment.dueDate)}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </li>
  )
}

/** Records that everything an apartment owes has been paid today */
function PayDialog({ debt, method, onMethod, onClose }: { debt: Debt; method: PaymentMethod; onMethod: (method: PaymentMethod) => void; onClose: () => void }) {
  const data = useData()
  const { apartment, owners, charges, credit, amount } = debt
  const [payerId, setPayerId] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const payer = owners.find((o) => o.id === payerId) ?? owners[0]
  const account = accountFor(data, apartment.buildingId, method)

  const pay = async () => {
    if (!account) return
    setIsSaving(true)
    const result = await run('registerPayment', [{
      apartmentId: apartment.id, payerName: payer ? ownerName(payer) : `Апартамент ${apartment.number}`, amount, paymentDate: today(), paymentMethod: method, cashAccountId: account.id,
      // Naming the charges makes the server refuse if someone has just recorded the same payment
      allocations: credit ? undefined : charges.map((c) => ({ assessmentItemId: c.item.id, amount: c.due })),
    }], `Ап. ${apartment.number} плати ${formatCurrency(amount)}`)
    setIsSaving(false)
    if (result.ok) onClose()
    else void reload()
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && !isSaving && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Ап. {apartment.number} плаща {formatCurrency(amount)}</DialogTitle>
          <DialogDescription>Плащането се записва с днешна дата.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[35dvh] divide-y overflow-y-auto rounded-md border text-sm">
          {charges.map((c) => <li key={c.item.id} className="flex justify-between gap-3 px-3 py-2"><span>{chargeName(data, c)}</span><span className="shrink-0 tabular-nums">{formatCurrency(c.due)}</span></li>)}
          {credit > 0 && <li className="flex justify-between gap-3 px-3 py-2"><span>Платено авансово</span><span className="shrink-0 tabular-nums">-{formatCurrency(credit)}</span></li>}
        </ul>
        {owners.length > 1 && <Select label="Платец" options={owners.map((o) => ({ value: o.id, label: ownerName(o) }))} value={payer?.id} onValueChange={setPayerId} disabled={isSaving} />}
        <Select label="Начин на плащане" options={optionsOf(PAYMENT_METHOD)} value={method} onValueChange={(value) => onMethod(value as PaymentMethod)} disabled={isSaving}
          hint={account ? `Парите постъпват в „${account.name}“.` : undefined} error={account ? undefined : 'Първо добавете каса или сметка в „Каси и сметки“.'} />
        <Link to={`/payments/new?apartment=${apartment.id}`} className="text-sm text-primary hover:underline">Друга сума, дата или сметка</Link>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Отказ</Button>
          <Button onClick={() => void pay()} disabled={isSaving || !account} aria-busy={isSaving}>{isSaving && <Loader2 className="animate-spin" />}Запиши плащането</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RemindDialog({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  const data = useData()
  const [text, setText] = useState(() => reminderText(data, debt))
  const [copied, setCopied] = useState<'yes' | 'failed'>()
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied('yes'), () => setCopied('failed'))
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Напомняне за ап. {debt.apartment.number}</DialogTitle>
          <DialogDescription>Копирайте текста и го поставете във Viber, SMS или имейл. Нищо не се изпраща само.</DialogDescription>
        </DialogHeader>
        <Textarea aria-label="Текст на напомнянето" rows={10} value={text} onChange={(e) => { setText(e.target.value); setCopied(undefined) }}
          error={copied === 'failed' ? 'Браузърът не позволи копирането. Маркирайте текста и го копирайте сами.' : undefined} />
        <DialogFooter>
          {'share' in navigator && <Button variant="outline" onClick={() => void navigator.share({ text }).catch(() => {})}><Share2 /> Сподели</Button>}
          <Button onClick={() => void copy()} aria-live="polite">{copied === 'yes' ? <><Check /> Копирано</> : <><Copy /> Копирай</>}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
