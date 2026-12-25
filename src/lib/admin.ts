import type { AppState, AuditLog, Payment, Row } from '../types/entities'
import type { Tx } from './tx'
import { AUDIT_ENTITY } from './labels'
import { allocateCredit, apartmentName, changes, requireAccount, requirePositive } from './operations'
import { getLedger, ownerName } from './selectors'
import { formatCurrency, formatDate, formatPeriod, sum, today } from './utils'

/**
 * What only the administrator can do, from the admin panel. It can remove or change almost anything,
 * so every function here writes to the audit log who did it and what was there before.
 */

export const DELETABLE = [
  'payments', 'transactions', 'expenses', 'recurringExpenses', 'assessments', 'feeTypes', 'cashAccounts', 'targetFunds', 'suppliers',
  'apartments', 'owners', 'residents', 'meetings', 'announcements', 'complaints', 'documents',
] as const
export type Deletable = (typeof DELETABLE)[number]

/** Money that came in without an apartment or a payer */
export const isCashIncome = (row: Row<'transactions'>) => row.type === 'income' && !row.paymentId

/** The records of a kind that can be deleted, with a name a person recognises */
export function deletableRecords(state: AppState, kind: Deletable): { id: string; name: string; detail: string }[] {
  const apartment = (id: string | undefined) => state.apartments.find((a) => a.id === id)?.number ?? '—'
  const fee = (id: string) => state.feeTypes.find((f) => f.id === id)?.name ?? 'Такса'
  switch (kind) {
    case 'payments': return state.payments.map((p) => ({ id: p.id, name: `${p.number}, ап. ${apartment(p.apartmentId)}`, detail: `${formatDate(p.paymentDate)}, ${p.payerName}, ${formatCurrency(p.amount)}${p.status === 'storno' ? ', сторнирано' : ''}` }))
    case 'transactions': return state.transactions.filter(isCashIncome).map((t) => ({ id: t.id, name: t.description, detail: `${formatDate(t.date)}, ${formatCurrency(t.amount)}` }))
    case 'expenses': return state.expenses.map((e) => ({ id: e.id, name: `${e.number}, ${e.description}`, detail: `${formatDate(e.date)}, ${formatCurrency(e.totalAmount)}` }))
    case 'recurringExpenses': return state.recurringExpenses.map((e) => ({ id: e.id, name: e.description, detail: `${formatCurrency(e.amount + e.vatAmount)} на месец` }))
    case 'assessments': return state.assessments.map((a) => ({
      id: a.id, name: `${fee(a.feeTypeId)}, ${formatPeriod(a.period)}`,
      detail: `${formatCurrency(sum(state.assessmentItems.filter((i) => i.assessmentId === a.id), (i) => i.amount))}${a.status === 'cancelled' ? ', анулирана' : ''}`,
    }))
    case 'feeTypes': return state.feeTypes.map((f) => ({ id: f.id, name: f.name, detail: `Изпратена ${state.assessments.filter((a) => a.feeTypeId === f.id).length} пъти` }))
    case 'cashAccounts': return state.cashAccounts.map((a) => ({ id: a.id, name: a.name, detail: formatCurrency(getLedger(state).balanceByAccount.get(a.id) ?? 0) }))
    case 'targetFunds': return state.targetFunds.map((f) => ({ id: f.id, name: f.name, detail: `Цел ${formatCurrency(f.targetAmount)}` }))
    case 'suppliers': return state.suppliers.map((s) => ({ id: s.id, name: s.name, detail: s.phone ?? '' }))
    case 'apartments': return state.apartments.map((a) => ({ id: a.id, name: apartmentName(a), detail: `Плащания: ${state.payments.filter((p) => p.apartmentId === a.id).length}` }))
    case 'owners': return state.owners.map((o) => ({ id: o.id, name: ownerName(o), detail: o.phone }))
    case 'residents': return state.residents.map((r) => ({ id: r.id, name: `${r.firstName} ${r.lastName}`, detail: r.apartmentId ? `Ап. ${apartment(r.apartmentId)}` : '' }))
    case 'meetings': return state.meetings.map((m) => ({ id: m.id, name: m.title, detail: formatDate(m.scheduledAt) }))
    case 'announcements': return state.announcements.map((a) => ({ id: a.id, name: a.title, detail: formatDate(a.publishAt) }))
    case 'complaints': return state.complaints.map((c) => ({ id: c.id, name: c.title, detail: c.reporterName }))
    case 'documents': return state.documents.map((d) => ({ id: d.id, name: d.title, detail: d.fileName }))
  }
}

/** No account may drop below zero because an old payment was removed or changed */
function keepCovered(tx: Tx, change: () => void) {
  const balances = () => getLedger({ ...tx.state }).balanceByAccount
  const before = balances()
  change()
  for (const [id, balance] of balances()) {
    if (balance < 0 && balance < (before.get(id) ?? 0)) throw new Error(`„${tx.get('cashAccounts', id).name}“ ще остане с отрицателна наличност: ${formatCurrency(balance)}.`)
  }
}

export function deleteForever(tx: Tx, kind: Deletable, ids: string[], reason: string) {
  keepCovered(tx, () => { for (const id of new Set(ids)) deleteRecord(tx, kind, id, reason) })
}

/** What is said about people in the log is only their name, so deleting them also removes their personal data */
const PERSONAL: Deletable[] = ['owners', 'residents', 'complaints']

function deleteRecord(tx: Tx, kind: Deletable, id: string, reason: string) {
  const row = tx.get(kind, id) as Row<Deletable>
  const record = deletableRecords(tx.state, kind).find((r) => r.id === id)
  if (!record) throw new Error('Това движение е част от плащане, разход или прехвърляне и не се изтрива само.')
  const { state } = tx

  switch (kind) {
    case 'payments': {
      for (const t of state.transactions.filter((x) => x.paymentId === id)) tx.remove('transactions', t.id)
      const { apartmentId } = tx.get('payments', id)
      tx.remove('payments', id)
      allocateCredit(tx, apartmentId)
      break
    }
    case 'expenses':
      for (const t of state.transactions.filter((x) => x.expenseId === id)) tx.remove('transactions', t.id)
      break
    case 'assessments': {
      const items = new Set(state.assessmentItems.filter((i) => i.assessmentId === id).map((i) => i.id))
      for (const item of items) tx.remove('assessmentItems', item)
      tx.remove('assessments', id)
      releaseAllocations(tx, items)
      break
    }
    case 'feeTypes':
      for (const a of state.assessments.filter((x) => x.feeTypeId === id)) deleteRecord(tx, 'assessments', a.id, reason)
      for (const rule of state.feeRules.filter((r) => r.feeTypeId === id)) tx.remove('feeRules', rule.id)
      break
    case 'cashAccounts':
      if ([...state.transactions, ...state.payments, ...state.expenses, ...state.recurringExpenses, ...state.targetFunds].some((x) => x.cashAccountId === id)) {
        throw new Error(`През „${record.name}“ са минали пари или се ползва от разход или фонд. Деактивирайте я, вместо да я изтривате.`)
      }
      break
    case 'targetFunds':
      for (const t of state.transactions.filter((x) => x.targetFundId === id)) tx.update('transactions', t.id, { targetFundId: undefined })
      break
    case 'suppliers':
      for (const e of state.expenses.filter((x) => x.supplierId === id)) tx.update('expenses', e.id, { supplierId: undefined })
      for (const e of state.recurringExpenses.filter((x) => x.supplierId === id)) tx.update('recurringExpenses', e.id, { supplierId: undefined })
      break
    case 'apartments': {
      for (const p of state.payments.filter((x) => x.apartmentId === id)) deleteRecord(tx, 'payments', p.id, reason)
      for (const item of state.assessmentItems.filter((x) => x.apartmentId === id)) tx.remove('assessmentItems', item.id)
      for (const o of state.ownerships.filter((x) => x.apartmentId === id)) tx.remove('ownerships', o.id)
      for (const r of state.residents.filter((x) => x.apartmentId === id)) tx.update('residents', r.id, { apartmentId: undefined })
      for (const c of state.complaints.filter((x) => x.apartmentId === id)) tx.update('complaints', c.id, { apartmentId: undefined })
      // Finished meetings keep their votes, because their protocol depends on them
      for (const m of state.meetings.filter((x) => x.status !== 'completed' && x.attendance.some((a) => a.apartmentId === id))) {
        tx.update('meetings', m.id, { attendance: m.attendance.filter((a) => a.apartmentId !== id) })
      }
      const finished = new Set(state.meetings.filter((m) => m.status === 'completed').map((m) => m.id))
      for (const v of state.votes.filter((x) => x.apartmentId === id && !finished.has(x.meetingId))) tx.remove('votes', v.id)
      break
    }
    case 'owners':
      if (state.users.some((u) => u.ownerId === id)) throw new Error(`${record.name} има потребителски профил. Първо го свържете с друг собственик от „Потребители“.`)
      for (const o of state.ownerships.filter((x) => x.ownerId === id)) tx.remove('ownerships', o.id)
      break
    case 'residents':
      if (state.users.some((u) => u.residentId === id)) throw new Error(`${record.name} има потребителски профил. Първо го свържете с друг живущ от „Потребители“.`)
      break
    case 'meetings':
      for (const v of state.votes.filter((x) => x.meetingId === id)) tx.remove('votes', v.id)
      break
  }
  if (tx.find(kind, id)) tx.remove(kind, id)

  const { id: _id, createdAt: _created, updatedAt: _updated, ...values } = row as unknown as Record<string, unknown>
  tx.log('delete', kind, { id, name: record.name, buildingId: 'buildingId' in row ? row.buildingId : tx.state.buildings[0]?.id },
    { oldValues: PERSONAL.includes(kind) ? undefined : { ...values, allocations: undefined }, newValues: { reason } })
}

/** Charges are gone, so the money that paid them goes to the next oldest ones */
function releaseAllocations(tx: Tx, itemIds: Set<string>) {
  const apartments = new Set<string>()
  for (const p of tx.state.payments.filter((x) => x.allocations.some((a) => itemIds.has(a.assessmentItemId)))) {
    tx.update('payments', p.id, { allocations: p.allocations.filter((a) => !itemIds.has(a.assessmentItemId)) })
    apartments.add(p.apartmentId)
  }
  for (const id of apartments) allocateCredit(tx, id)
}

export type PaymentEdit = Pick<Payment, 'payerName' | 'amount' | 'paymentDate' | 'paymentMethod' | 'reference' | 'cashAccountId'>

export function editPayment(tx: Tx, id: string, input: PaymentEdit, reason: string) {
  const payment = tx.get('payments', id)
  if (payment.status === 'storno') throw new Error('Плащането е сторнирано и не може да се променя.')
  requirePositive(input.amount)
  if (input.paymentDate > today()) throw new Error('Датата на плащането е в бъдещето.')
  if (input.cashAccountId !== payment.cashAccountId) requireAccount(tx, input.cashAccountId, payment.buildingId)
  const changed = changes(payment, input)
  if (!Object.keys(changed.newValues).length) throw new Error('Няма направени промени.')

  keepCovered(tx, () => {
    let left = input.amount
    const allocations = payment.allocations.flatMap((a) => {
      const amount = Math.min(a.amount, left)
      left -= amount
      return amount > 0 ? [{ ...a, amount }] : []
    })
    tx.update('payments', id, { ...input, allocations })
    for (const t of tx.state.transactions.filter((x) => x.paymentId === id)) {
      tx.update('transactions', t.id, { amount: input.amount, date: input.paymentDate, cashAccountId: input.cashAccountId })
    }
    if (input.amount !== payment.amount) allocateCredit(tx, payment.apartmentId)
  })
  tx.log('update', 'payments', { id, name: payment.number, buildingId: payment.buildingId }, { ...changed, newValues: { ...changed.newValues, reason } })
}

/** Money without a payer, such as a donation. It is an ordinary income in the cash book, not a payment by an apartment. */
export function registerCash(tx: Tx, { cashAccountId, amount, date, description }: { cashAccountId: string; amount: number; date: string; description: string }) {
  requirePositive(amount)
  if (date > today()) throw new Error('Датата е в бъдещето.')
  const { buildingId } = tx.get('cashAccounts', cashAccountId)
  const account = requireAccount(tx, cashAccountId, buildingId)
  const income = tx.insert('transactions', { cashAccountId, buildingId, type: 'income', amount, date, description: `Без платец: ${description}` })
  tx.log('payment', 'transactions', { id: income.id, name: income.description, buildingId }, { newValues: { amount, account: account.name, date } })
}

// ─── Upkeep ──────────────────────────────────────────────────────────────────

const CLEARABLE: AuditLog['entityType'][] = ['announcements', 'complaints', 'documents']

/** Everyday entries older than a year. Whatever concerns money, accounts of users or something deleted stays for good. */
export function oldHistory(state: AppState): AuditLog[] {
  const now = today()
  const limit = `${Number(now.slice(0, 4)) - 1}${now.slice(4)}`
  return state.auditLogs.filter((l) => l.createdAt < limit && (l.action === 'login' || l.action === 'logout' || (CLEARABLE.includes(l.entityType) && l.action !== 'delete')))
}

export function clearOldHistory(tx: Tx) {
  const old = oldHistory(tx.state)
  if (!old.length) throw new Error('Няма стари записи за изчистване.')
  const ids = new Set(old.map((l) => l.id))
  tx.state.auditLogs = tx.state.auditLogs.filter((l) => !ids.has(l.id))
  const dates = old.map((l) => l.createdAt).sort()
  tx.log('delete', 'auditLogs', { id: tx.actor.id, name: `Изчистени стари записи: ${old.length}`, buildingId: tx.state.buildings[0]?.id },
    { oldValues: { count: old.length, from: dates[0], to: dates.at(-1) } })
}

export interface Problem {
  text: string
  /** Missing when a person has to decide */
  fix?: (tx: Tx) => void
}

/** Looks for records that point to nothing and for sums that do not match */
export function findProblems(state: AppState): Problem[] {
  const ledger = getLedger(state)
  const ids = (rows: { id: string }[]) => new Set(rows.map((r) => r.id))
  const apartments = ids(state.apartments), owners = ids(state.owners), residents = ids(state.residents), assessments = ids(state.assessments)
  const items = ids(state.assessmentItems), feeTypes = ids(state.feeTypes)
  const problems: Problem[] = []

  for (const o of state.ownerships.filter((x) => !apartments.has(x.apartmentId) || !owners.has(x.ownerId))) problems.push({ text: 'Собственост без апартамент или собственик', fix: (tx) => tx.remove('ownerships', o.id) })
  for (const r of state.residents.filter((x) => x.apartmentId && !apartments.has(x.apartmentId))) problems.push({ text: `${r.firstName} ${r.lastName} е в апартамент, който не съществува`, fix: (tx) => { tx.update('residents', r.id, { apartmentId: undefined }) } })
  for (const r of state.feeRules.filter((x) => !feeTypes.has(x.feeTypeId))) problems.push({ text: 'Цена на такса, която не съществува', fix: (tx) => tx.remove('feeRules', r.id) })
  for (const i of state.assessmentItems.filter((x) => !assessments.has(x.assessmentId) || !apartments.has(x.apartmentId))) {
    problems.push({ text: `Задължение за ${formatCurrency(i.amount)} без апартамент или такса`, fix: (tx) => { tx.remove('assessmentItems', i.id); releaseAllocations(tx, new Set([i.id])) } })
  }
  for (const p of state.payments) {
    const lost = p.allocations.filter((a) => !items.has(a.assessmentItemId)).map((a) => a.assessmentItemId)
    if (lost.length) problems.push({ text: `${p.number} покрива задължение, което не съществува`, fix: (tx) => releaseAllocations(tx, new Set(lost)) })
    if (sum(p.allocations, (a) => a.amount) > p.amount) problems.push({ text: `${p.number} покрива повече, отколкото е платено` })
    const booked = sum(state.transactions.filter((t) => t.paymentId === p.id && t.type === 'income'), (t) => t.amount)
    if (booked !== p.amount) problems.push({ text: `${p.number} е за ${formatCurrency(p.amount)}, а в касата са записани ${formatCurrency(booked)}` })
  }
  for (const a of state.apartments) {
    if (ledger.creditByApartment.has(a.id) && ledger.debtByApartment.has(a.id)) problems.push({ text: `${apartmentName(a)} има аванс и неплатени задължения едновременно`, fix: (tx) => allocateCredit(tx, a.id) })
  }
  for (const a of state.cashAccounts) {
    const balance = ledger.balanceByAccount.get(a.id) ?? 0
    if (balance < 0) problems.push({ text: `„${a.name}“ е с отрицателна наличност: ${formatCurrency(balance)}` })
  }
  for (const u of state.users.filter((x) => (x.ownerId && !owners.has(x.ownerId)) || (x.residentId && !residents.has(x.residentId)))) {
    problems.push({ text: `Профилът на ${u.name} е свързан с човек, който не съществува. Свържете го отново от „Потребители“` })
  }
  return problems
}

export function repairData(tx: Tx) {
  const fixable = findProblems({ ...tx.state }).filter((p) => p.fix)
  if (!fixable.length) throw new Error('Няма какво да се поправи.')
  for (const problem of fixable) problem.fix!(tx)
  tx.log('update', 'session', { id: tx.actor.id, name: `Поправени данни: ${fixable.length}`, buildingId: tx.state.buildings[0]?.id }, { newValues: { fixed: fixable.map((p) => p.text).join('; ') } })
}

export const kindLabel = (kind: Deletable) => (kind === 'transactions' ? 'Приход без платец' : AUDIT_ENTITY[kind])
