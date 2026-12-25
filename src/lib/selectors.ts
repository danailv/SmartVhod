import type {
  AgendaItem, Apartment, AppState, Assessment, AssessmentItem, Building, Meeting, Owner, QuorumRule,
  Transaction, User, Vote, VoteChoice,
} from '../types/entities'
import { sum, today } from './utils'

/** Balances are always derived from the records, so they cannot drift apart. */
export interface Ledger {
  paidByItem: Map<string, number>
  creditByApartment: Map<string, number>
  /** Unpaid charges per apartment, before credit */
  debtByApartment: Map<string, number>
  overdueByApartment: Map<string, number>
  balanceByAccount: Map<string, number>
  raisedByFund: Map<string, number>
}

const cache = new WeakMap<AppState, Ledger>()

const add = (map: Map<string, number>, key: string, value: number) => map.set(key, (map.get(key) ?? 0) + value)

export function transactionSign(transaction: Pick<Transaction, 'type'>): 1 | -1 {
  return transaction.type === 'expense' || transaction.type === 'transfer_out' || transaction.type === 'income_reversal' ? -1 : 1
}

export function getLedger(state: AppState): Ledger {
  const cached = cache.get(state)
  if (cached) return cached

  const ledger: Ledger = {
    paidByItem: new Map(),
    creditByApartment: new Map(),
    debtByApartment: new Map(),
    overdueByApartment: new Map(),
    balanceByAccount: new Map(state.cashAccounts.map((a) => [a.id, a.initialBalance])),
    raisedByFund: new Map(state.targetFunds.map((f) => [f.id, f.initialAmount])),
  }

  for (const payment of state.payments) {
    if (payment.status !== 'completed') continue
    for (const allocation of payment.allocations) add(ledger.paidByItem, allocation.assessmentItemId, allocation.amount)
    const credit = payment.amount - sum(payment.allocations, (a) => a.amount)
    if (credit > 0) add(ledger.creditByApartment, payment.apartmentId, credit)
  }

  const assessments = new Map(state.assessments.map((a) => [a.id, a]))
  const now = today()
  for (const item of state.assessmentItems) {
    const assessment = assessments.get(item.assessmentId)
    if (!assessment || assessment.status === 'cancelled') continue
    const due = item.amount - (ledger.paidByItem.get(item.id) ?? 0)
    if (due <= 0) continue
    add(ledger.debtByApartment, item.apartmentId, due)
    if (assessment.dueDate < now) add(ledger.overdueByApartment, item.apartmentId, due)
  }

  for (const transaction of state.transactions) {
    const signed = transaction.amount * transactionSign(transaction)
    add(ledger.balanceByAccount, transaction.cashAccountId, signed)
    if (transaction.targetFundId) add(ledger.raisedByFund, transaction.targetFundId, signed)
  }

  cache.set(state, ledger)
  return ledger
}

/** Positive: the apartment owes money. Negative: it has credit. */
export function apartmentBalance(ledger: Ledger, apartmentId: string): number {
  return (ledger.debtByApartment.get(apartmentId) ?? 0) - (ledger.creditByApartment.get(apartmentId) ?? 0)
}

export const itemDue = (ledger: Ledger, item: AssessmentItem) => item.amount - (ledger.paidByItem.get(item.id) ?? 0)

export type AssessmentState = 'paid' | 'partial' | 'unpaid' | 'overdue' | 'cancelled'

export function chargeState(assessment: Pick<Assessment, 'status' | 'dueDate'>, amount: number, paid: number): AssessmentState {
  if (assessment.status === 'cancelled') return 'cancelled'
  if (paid >= amount) return 'paid'
  if (assessment.dueDate < today()) return 'overdue'
  return paid > 0 ? 'partial' : 'unpaid'
}

export function assessmentTotals(state: AppState, ledger: Ledger, assessment: Assessment) {
  const items = state.assessmentItems.filter((i) => i.assessmentId === assessment.id)
  const amount = sum(items, (i) => i.amount)
  const paid = sum(items, (i) => ledger.paidByItem.get(i.id) ?? 0)
  return { items, amount, paid, due: assessment.status === 'cancelled' ? 0 : amount - paid, state: chargeState(assessment, amount, paid) }
}

/** Unpaid fees that the owner has not looked at yet */
export function newFees(state: AppState, ledger: Ledger, user: User): { item: AssessmentItem; assessment: Assessment }[] {
  if (user.role !== 'owner') return []
  const assessments = new Map(state.assessments.filter((a) => a.status === 'published' && a.createdAt > (user.feesSeenAt ?? '')).map((a) => [a.id, a]))
  return state.assessmentItems.flatMap((item) => {
    const assessment = assessments.get(item.assessmentId)
    return assessment && itemDue(ledger, item) > 0 ? [{ item, assessment }] : []
  })
}

/** Real income and expenses. Transfers between accounts do not count, and reversals are subtracted. */
export function cashFlow(transactions: Transaction[], from = '', to = '9999') {
  let income = 0
  let expenses = 0
  for (const t of transactions) {
    const day = t.date.slice(0, 10)
    if (day < from || day > to) continue
    if (t.type === 'income') income += t.amount
    else if (t.type === 'income_reversal') income -= t.amount
    else if (t.type === 'expense') expenses += t.amount
    else if (t.type === 'expense_reversal') expenses -= t.amount
  }
  return { income, expenses, net: income - expenses }
}

export const ownerName = (owner: Pick<Owner, 'firstName' | 'lastName' | 'isCompany' | 'companyName'> | undefined): string =>
  !owner ? '—' : owner.isCompany && owner.companyName ? owner.companyName : `${owner.firstName} ${owner.lastName}`.trim()

const isCurrent = (startDate: string | undefined, endDate: string | undefined) => {
  const now = today()
  return (!startDate || startDate <= now) && (!endDate || endDate > now)
}

export const currentOwnerships = (state: Pick<AppState, 'ownerships'>, apartmentId: string) =>
  state.ownerships.filter((o) => o.apartmentId === apartmentId && isCurrent(o.startDate, o.endDate))

export function apartmentOwners(state: Pick<AppState, 'ownerships' | 'owners'>, apartmentId: string): Owner[] {
  const ids = new Set(currentOwnerships(state, apartmentId).map((o) => o.ownerId))
  return state.owners.filter((o) => ids.has(o.id))
}

export const apartmentOwnerNames = (state: Pick<AppState, 'ownerships' | 'owners'>, apartmentId: string): string =>
  apartmentOwners(state, apartmentId).map(ownerName).join(', ') || '—'

export function ownerApartments(state: Pick<AppState, 'ownerships' | 'apartments'>, ownerId: string): Apartment[] {
  const ids = new Set(state.ownerships.filter((o) => o.ownerId === ownerId && isCurrent(o.startDate, o.endDate)).map((o) => o.apartmentId))
  return state.apartments.filter((a) => ids.has(a.id))
}

export const apartmentResidents = (state: Pick<AppState, 'residents'>, apartmentId: string) =>
  state.residents.filter((r) => r.apartmentId === apartmentId && isCurrent(r.moveInDate, r.moveOutDate))

/** How many people the fees count: the number entered for the apartment, or else its registered residents */
export const peopleCount = (state: Pick<AppState, 'residents'>, apartment: Apartment): number =>
  apartment.people ?? apartmentResidents(state, apartment.id).length

/** Apartments that belong to the signed-in owner or resident */
export function userApartments(state: Pick<AppState, 'ownerships' | 'apartments' | 'residents'>, user: User): Apartment[] {
  if (user.role === 'owner' && user.ownerId) return ownerApartments(state, user.ownerId)
  if (user.role === 'resident' && user.residentId) {
    const resident = state.residents.find((r) => r.id === user.residentId && isCurrent(r.moveInDate, r.moveOutDate))
    return state.apartments.filter((a) => a.id === resident?.apartmentId)
  }
  return []
}

export function userBuildings(state: AppState, user: User): Building[] {
  if (user.role === 'system_admin') return state.buildings
  const ids = user.role === 'owner' || user.role === 'resident'
    ? new Set(userApartments(state, user).map((a) => a.buildingId))
    : new Set(user.buildingIds)
  return state.buildings.filter((b) => ids.has(b.id))
}

export function requiredQuorum(rule: QuorumRule): number {
  if (rule.type === 'custom') return rule.customPercentage ?? 50
  return rule.type === 'two_thirds' ? 200 / 3 : 50
}

const EPSILON = 0.001

export function quorum(meeting: Pick<Meeting, 'attendance' | 'quorumRule'>) {
  const represented = sum(meeting.attendance, (a) => a.idealParts)
  const required = requiredQuorum(meeting.quorumRule)
  // "simple majority" means strictly more than half; the others are a minimum
  const reached = meeting.quorumRule.type === 'simple_majority' ? represented > required + EPSILON : represented >= required - EPSILON
  return { represented, required, reached }
}

export function voteResult(meeting: Meeting, item: AgendaItem, votes: Vote[]) {
  const totals: Record<VoteChoice, number> = { for: 0, against: 0, abstain: 0 }
  for (const vote of votes) if (vote.agendaItemId === item.id) totals[vote.choice] += vote.idealParts
  const { represented } = quorum(meeting)
  const passed = item.majority === 'two_thirds_total'
    ? totals.for >= 200 / 3 - EPSILON
    : totals.for > (item.majority === 'half_total' ? 50 : represented / 2) + EPSILON
  return { ...totals, count: votes.filter((v) => v.agendaItemId === item.id).length, passed }
}
