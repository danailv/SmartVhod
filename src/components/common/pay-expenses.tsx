import { useState } from 'react'
import { CheckCheck, Loader2 } from 'lucide-react'
import { useData, useUser } from '../../contexts/AuthContext'
import { run } from '../../lib/run'
import { cn, formatCurrency, formatDate, sum } from '../../lib/utils'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'

/** Pays every unpaid expense at once, after showing what will be paid and from where */
export function PayAllButton() {
  const { expenses } = useData()
  const { canEdit } = useUser()
  const [isOpen, setIsOpen] = useState(false)
  if (!canEdit('expenses')) return null
  return (
    <>
      <Button variant="outline" disabled={!expenses.some((e) => e.status === 'pending')} onClick={() => setIsOpen(true)}><CheckCheck /> Плати всички</Button>
      {isOpen && <PayAllDialog onClose={() => setIsOpen(false)} />}
    </>
  )
}

function PayAllDialog({ onClose }: { onClose: () => void }) {
  const { expenses, cashAccounts, ledger } = useData()
  const [skipped, setSkipped] = useState<string[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const pending = expenses.filter((e) => e.status === 'pending').sort((a, b) => (a.dueDate ?? a.date).localeCompare(b.dueDate ?? b.date))
  const chosen = pending.filter((e) => !skipped.includes(e.id))
  const total = sum(chosen, (e) => e.totalAmount)
  const accounts = cashAccounts.flatMap((account) => {
    const own = chosen.filter((e) => e.cashAccountId === account.id)
    const amount = sum(own, (e) => e.totalAmount), available = ledger.balanceByAccount.get(account.id) ?? 0
    return own.length ? [{ account, amount, available, isShort: amount > available }] : []
  })

  const pay = async () => {
    setIsSaving(true)
    const result = await run('payExpenses', [chosen.map((e) => e.id), total], chosen.length === 1 ? 'Разходът е платен' : `Платени са ${chosen.length} разхода`)
    setIsSaving(false)
    if (result.ok) onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Плащане на неплатените разходи</DialogTitle>
          <DialogDescription>Махнете отметката на тези, които не искате да плащате сега.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[45dvh] divide-y overflow-y-auto rounded-md border text-sm">
          {pending.map((e) => (
            <li key={e.id}>
              <label className="flex items-start gap-3 px-3 py-2.5">
                <Checkbox className="mt-0.5" disabled={isSaving} checked={!skipped.includes(e.id)} aria-label={`${e.number}, ${e.description}`}
                  onCheckedChange={(checked) => setSkipped(checked === true ? skipped.filter((id) => id !== e.id) : [...skipped, e.id])} />
                <span className="min-w-0 flex-1">{e.description}<span className="block text-xs text-muted-foreground">{e.dueDate ? `Срок: ${formatDate(e.dueDate)}` : formatDate(e.date)}</span></span>
                <span className="shrink-0 font-medium tabular-nums">{formatCurrency(e.totalAmount)}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="space-y-1 text-sm">
          {accounts.map(({ account, amount, available, isShort }) => (
            <p key={account.id} className={cn('text-muted-foreground', isShort && 'text-destructive')}>
              От „{account.name}“: {formatCurrency(amount)}. {isShort ? 'Няма достатъчно пари: наличност' : 'Наличност'} {formatCurrency(available)}.
            </p>
          ))}
          <p className="flex justify-between pt-1 text-base font-semibold"><span>Общо</span><span className="tabular-nums">{formatCurrency(total)}</span></p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Отказ</Button>
          <Button onClick={() => void pay()} disabled={isSaving || !chosen.length || accounts.some((a) => a.isShort)} aria-busy={isSaving}>{isSaving && <Loader2 className="animate-spin" />}Плати</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
