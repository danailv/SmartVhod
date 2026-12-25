import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CircleCheck, Coins, Download, History, Loader2, Minus, Pencil, Plus, Settings, Square, Trash2, Undo2, Wand2, Wrench, X } from 'lucide-react'
import { useData } from '../../contexts/AuthContext'
import { oldHistory, DELETABLE, deletableRecords, findProblems, kindLabel, type Deletable } from '../../lib/admin'
import { downloadText } from '../../lib/export'
import { PAYMENT_METHOD, optionsOf } from '../../lib/labels'
import { attempt, run } from '../../lib/run'
import { request } from '../../lib/session'
import { cn, formatCurrency, matches, today } from '../../lib/utils'
import { choice, date, euros, money, optionalText, text } from '../../lib/validation'
import type { Payment } from '../../types/entities'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Select } from '../ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { useConfirm } from './confirm'
import { FormDialog, FormGrid, FormInput, FormSelect } from './form'
import { SearchInput } from './page'

/** Its own colours, so nobody takes it for an ordinary page */
const COLOURS = { '--primary': '#7c3aed', '--primary-foreground': '#ffffff', '--ring': '#7c3aed' } as CSSProperties

/** The administrator's window. It floats over the pages and stays open while they change. */
export function AdminWindow({ onClose }: { onClose: () => void }) {
  const [position, setPosition] = useState(() => ({ x: Math.max(0, window.innerWidth - 520), y: 80 }))
  const [isSmall, setIsSmall] = useState(false)
  const grip = useRef<{ x: number; y: number } | null>(null)

  const start = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    grip.current = { x: e.clientX - position.x, y: e.clientY - position.y }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    if (!grip.current) return
    setPosition({ x: Math.max(0, e.clientX - grip.current.x), y: Math.max(0, e.clientY - grip.current.y) })
  }
  const stop = () => { grip.current = null }

  return (
    <section
      role="region"
      aria-label="Админ панел"
      // The limits keep the title bar on the screen, also after the browser window gets smaller
      style={{ ...COLOURS, left: `min(${position.x}px, max(0px, 100vw - 31rem))`, top: `min(${position.y}px, 100dvh - 3rem)` }}
      className="fixed z-40 flex lg:z-50 max-h-[min(42rem,calc(100dvh-1rem))] w-[min(31rem,100vw)] flex-col overflow-hidden rounded-xl border-2 border-violet-600 bg-violet-50 text-sm shadow-2xl dark:bg-[#1d1433]"
    >
      <header
        onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}
        className="flex shrink-0 cursor-move touch-none select-none items-center gap-2 bg-gradient-to-r from-violet-700 to-fuchsia-600 px-4 py-2 text-white"
      >
        <Wand2 className="h-4 w-4" aria-hidden="true" />
        <h2 className="flex-1 font-semibold">Админ панел</h2>
        <button type="button" className="rounded p-1.5 hover:bg-white/20" onClick={() => setIsSmall(!isSmall)} aria-label={isSmall ? 'Разгъни панела' : 'Сгъни панела'}>{isSmall ? <Square className="h-4 w-4" /> : <Minus className="h-4 w-4" />}</button>
        <button type="button" className="rounded p-1.5 hover:bg-white/20" onClick={onClose} aria-label="Затвори панела"><X className="h-4 w-4" /></button>
      </header>
      {/* Hidden, not removed, so a half-filled form survives */}
      <div className={cn('min-h-0 flex-1 overflow-y-auto p-4', isSmall && 'hidden')}>
        <Tabs defaultValue="records">
          <TabsList>
            <TabsTrigger value="records">Записи</TabsTrigger>
            <TabsTrigger value="cash">Без платец</TabsTrigger>
            <TabsTrigger value="upkeep">Поддръжка</TabsTrigger>
          </TabsList>
          <TabsContent value="records"><Records /></TabsContent>
          <TabsContent value="cash"><CashIncome /></TabsContent>
          <TabsContent value="upkeep"><Upkeep /></TabsContent>
        </Tabs>
        <p className="mt-4 text-xs text-muted-foreground">Всяка промяна оттук остава в одитния журнал.</p>
      </div>
    </section>
  )
}

const SHOWN = 50

function Records() {
  const data = useData()
  const confirm = useConfirm()
  const [kind, setKind] = useState<Deletable>('payments')
  const [query, setQuery] = useState('')
  const [marked, setMarked] = useState<string[]>([])
  const [edited, setEdited] = useState<Payment | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const found = deletableRecords(data, kind).filter((r) => matches(query, r.name, r.detail)).reverse()
  const shown = found.slice(0, SHOWN)
  // Only what is on the screen can be deleted
  const chosen = shown.filter((r) => marked.includes(r.id))

  const remove = async () => {
    const names = chosen.slice(0, 5).map((r) => r.name).join('; ')
    const reason = await confirm({
      title: chosen.length === 1 ? 'Изтриване завинаги?' : `Изтриване на ${chosen.length} записа завинаги?`,
      description: `${names}${chosen.length > 5 ? ' и още' : ''}. ${CONSEQUENCE[kind] ?? ''} Не може да се върне. В журнала остава кой, какво и защо е изтрил.`,
      reasonLabel: 'Причина', confirmLabel: 'Изтрий завинаги', destructive: true,
    })
    if (reason === undefined) return
    setIsBusy(true)
    if ((await run('deleteForever', [kind, chosen.map((r) => r.id), reason], chosen.length === 1 ? 'Записът е изтрит' : `Изтрити са ${chosen.length} записа`)).ok) setMarked([])
    setIsBusy(false)
  }
  const storno = async (payment: Payment) => {
    const reason = await confirm({ title: `Сторниране на ${payment.number}?`, description: `${formatCurrency(payment.amount)} излизат от касата. Плащането остава в историята.`, reasonLabel: 'Причина', confirmLabel: 'Сторнирай', destructive: true })
    if (reason !== undefined) await run('stornoPayment', [payment.id, reason], 'Плащането е сторнирано')
  }

  return (
    <div className="space-y-3">
      <Select label="Вид запис" options={DELETABLE.map((k) => ({ value: k, label: kindLabel(k) }))} value={kind} onValueChange={(value) => { setKind(value as Deletable); setMarked([]); setQuery('') }} />
      <div className="flex gap-2">
        <div className="min-w-0 flex-1 [&>*]:max-w-none"><SearchInput value={query} onChange={setQuery} placeholder="Търсене" /></div>
        {kind === 'payments' && <Button asChild><Link to="/payments/new"><Plus /> Ново</Link></Button>}
      </div>
      {shown.length === 0 ? <p className="py-6 text-center text-muted-foreground">Няма записи.</p> : (
        <ul className="max-h-72 divide-y overflow-y-auto rounded-md border bg-card">
          {shown.map((record) => {
            const payment = kind === 'payments' ? data.payments.find((p) => p.id === record.id && p.status === 'completed') : undefined
            return (
              <li key={record.id} className="flex items-center gap-1 pr-2">
                <label className="flex min-w-0 flex-1 items-start gap-3 px-3 py-2">
                  <Checkbox className="mt-0.5" checked={marked.includes(record.id)} aria-label={record.name}
                    onCheckedChange={(checked) => setMarked(checked === true ? [...marked, record.id] : marked.filter((id) => id !== record.id))} />
                  <span className="min-w-0"><span className="block break-words">{record.name}</span><span className="block text-xs text-muted-foreground">{record.detail}</span></span>
                </label>
                {payment && <>
                  <Button variant="ghost" size="icon" onClick={() => setEdited(payment)} aria-label={`Поправи ${payment.number}`}><Pencil /></Button>
                  <Button variant="ghost" size="icon" onClick={() => void storno(payment)} aria-label={`Сторнирай ${payment.number}`}><Undo2 /></Button>
                </>}
              </li>
            )
          })}
        </ul>
      )}
      {found.length > SHOWN && <p className="text-xs text-muted-foreground">Показани са последните {SHOWN} от {found.length}. Използвайте търсенето за останалите.</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!shown.length} onClick={() => setMarked(chosen.length === shown.length ? [] : shown.map((r) => r.id))}>{shown.length > 0 && chosen.length === shown.length ? 'Махни отметките' : 'Избери всички'}</Button>
        <Button variant="destructive" disabled={!chosen.length || isBusy} aria-busy={isBusy} onClick={() => void remove()}>{isBusy ? <Loader2 className="animate-spin" /> : <Trash2 />} Изтрий завинаги{chosen.length > 0 && ` (${chosen.length})`}</Button>
      </div>
      {edited && <EditPayment payment={edited} onClose={() => setEdited(null)} />}
    </div>
  )
}

/** What disappears or changes together with the record */
const CONSEQUENCE: Partial<Record<Deletable, string>> = {
  payments: 'Парите излизат от касата, а платените задължения стават отново дължими.',
  transactions: 'Парите излизат от касата.',
  expenses: 'Ако разходът е платен, парите се връщат в касата.',
  assessments: 'Задълженията на апартаментите по тази такса изчезват, а платеното по тях покрива други такси или остава като аванс.',
  feeTypes: 'Изтриват се и всички изпращания на таксата със задълженията по тях.',
  apartments: 'Изтриват се и плащанията, задълженията и собствеността на апартамента.',
  owners: 'Изтрива се и историята на собствеността.',
  meetings: 'Изтриват се и гласовете.',
}

const paymentSchema = z.object({
  payerName: text('Въведете платец'), amount: money, paymentDate: date.refine((d) => d <= today(), 'Датата е в бъдещето'),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'card', 'other']), cashAccountId: choice('Изберете каса или сметка'), reference: optionalText, reason: text('Въведете причина'),
})

function EditPayment({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const { cashAccounts } = useData()
  const form = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      payerName: payment.payerName, amount: euros(payment.amount) as unknown, paymentDate: payment.paymentDate, paymentMethod: payment.paymentMethod,
      cashAccountId: payment.cashAccountId, reference: payment.reference ?? '', reason: '',
    },
  })
  return (
    <FormDialog form={form} title={`Поправка на ${payment.number}`} description="Старите и новите стойности остават в одитния журнал." onClose={onClose}
      onSubmit={async ({ reason, ...values }) => { if ((await run('editPayment', [payment.id, values, reason], 'Плащането е поправено')).ok) onClose() }}>
      <FormGrid>
        <FormInput name="payerName" label="Платец" />
        <FormInput name="amount" label="Сума (€)" type="number" step="0.01" min={0} />
        <FormInput name="paymentDate" label="Дата" type="date" max={today()} />
        <FormSelect name="paymentMethod" label="Начин на плащане" options={optionsOf(PAYMENT_METHOD)} />
        <FormSelect name="cashAccountId" label="Постъпва в" options={cashAccounts.filter((a) => a.isActive || a.id === payment.cashAccountId).map((a) => ({ value: a.id, label: a.name }))} />
        <FormInput name="reference" label="Основание (по избор)" />
      </FormGrid>
      <FormInput name="reason" label="Причина за поправката" />
    </FormDialog>
  )
}

const cashSchema = z.object({ cashAccountId: choice('Изберете каса или сметка'), amount: money, date: date.refine((d) => d <= today(), 'Датата е в бъдещето'), description: text('Опишете откъде са парите') })

function CashIncome() {
  const { cashAccounts, ledger } = useData()
  const accounts = cashAccounts.filter((a) => a.isActive)
  const form = useForm({
    resolver: zodResolver(cashSchema),
    defaultValues: { cashAccountId: (accounts.find((a) => a.type === 'cash') ?? accounts[0])?.id ?? '', amount: '' as unknown, date: today(), description: '' },
  })
  return (
    <FormProvider {...form}>
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (values) => {
        if ((await run('registerCash', [values], 'Парите са записани')).ok) form.reset({ ...form.getValues(), amount: '', description: '' })
      })}>
        <p>Пари, които не са от апартамент, например дарение. Платец не се посочва. Сумата влиза в касата, в отчетите и в журнала.</p>
        <FormSelect name="cashAccountId" label="Постъпва в" options={accounts.map((a) => ({ value: a.id, label: `${a.name}, ${formatCurrency(ledger.balanceByAccount.get(a.id) ?? 0)}` }))} />
        <FormGrid>
          <FormInput name="amount" label="Сума (€)" type="number" step="0.01" min={0} />
          <FormInput name="date" label="Дата" type="date" max={today()} />
        </FormGrid>
        <FormInput name="description" label="Откъде са парите" placeholder="Дарение за градината" />
        <Button type="submit" disabled={form.formState.isSubmitting}><Coins /> Запиши</Button>
      </form>
    </FormProvider>
  )
}

function Upkeep() {
  const data = useData()
  const confirm = useConfirm()
  const [isBusy, setIsBusy] = useState(false)
  const problems = findProblems(data)
  const old = oldHistory(data).length

  const work = async (action: () => Promise<unknown>) => {
    setIsBusy(true)
    await action()
    setIsBusy(false)
  }
  const clear = async () => {
    if (await confirm({ title: `Изчистване на ${old} стари записа?`, description: 'Премахват се входове, обявления, сигнали и документи отпреди повече от година. Записите за пари, потребители и изтривания остават. Самото изчистване също се записва.', confirmLabel: 'Изчисти', destructive: true }) === undefined) return
    await work(() => run('clearOldHistory', [], 'Старите записи са изчистени'))
  }

  return (
    <div className="space-y-3">
      <Box title="Проверка на данните">
        {problems.length === 0 ? <p className="flex items-center gap-2 text-success"><CircleCheck className="h-4 w-4" /> Всичко е наред.</p> : <>
          <ul className="max-h-40 list-disc space-y-1 overflow-y-auto pl-5">{problems.map((p, i) => <li key={i}>{p.text}{!p.fix && <span className="text-muted-foreground"> (проверете ръчно)</span>}</li>)}</ul>
          {problems.some((p) => p.fix) && <Button size="sm" disabled={isBusy} onClick={() => void work(() => run('repairData', [], 'Данните са поправени'))}><Wrench /> Поправи</Button>}
        </>}
      </Box>
      <Box title="Стари записи в журнала">
        <p>{old ? `${old} записа за входове, обявления, сигнали и документи са отпреди повече от година.` : 'Няма ежедневни записи отпреди повече от година.'}</p>
        <Button size="sm" variant="outline" disabled={!old || isBusy} onClick={() => void clear()}><History /> Изчисти старите</Button>
      </Box>
      <Box title="Архив и начало отначало">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void work(() => attempt(async () => downloadText(JSON.stringify(await request({ action: 'exportData' })), `smartvhod-${today()}.json`), 'Архивът е изтеглен'))}><Download /> Изтегли архив</Button>
          <Button size="sm" variant="outline" asChild><Link to="/settings"><Settings /> Възстановяване и изчистване</Link></Button>
        </div>
      </Box>
    </div>
  )
}

const Box = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="space-y-2 rounded-md border bg-card p-3"><h3 className="font-medium">{title}</h3>{children}</div>
)
