import type { AppState, AuditLog, Expense, Transaction, User } from '../types/entities'
import { canEdit, canReadDocument, canView } from './permissions'
import { userApartments, userBuildings } from './selectors'
import { EXPENSE_CATEGORY, TRANSACTION_TYPE } from './labels'

const PERSONAL: AuditLog['entityType'][] = ['owners', 'residents', 'users']

/**
 * The part of the data this user may see. It runs on the server and nothing else leaves it,
 * so whatever is not removed here can be read by the user, even when no page shows it.
 */
export function scopeState(state: AppState, user: User): AppState {
  const { role } = user
  const isPrivate = role === 'owner' || role === 'resident'
  const isManager = canEdit(role, 'buildings')
  const now = new Date().toISOString()

  const buildings = userBuildings(state, user)
  const buildingIds = new Set(buildings.map((b) => b.id))
  const inBuilding = (row: { buildingId?: string }) => row.buildingId !== undefined && buildingIds.has(row.buildingId)

  const apartments = isPrivate ? userApartments(state, user) : state.apartments.filter(inBuilding)
  const apartmentIds = new Set(apartments.map((a) => a.id))
  const inApartment = (row: { apartmentId?: string }) => row.apartmentId !== undefined && apartmentIds.has(row.apartmentId)
  // Tenants do not see what the owner owes or who the owner is
  const seesCharges = role !== 'resident'

  const ownerships = seesCharges ? state.ownerships.filter(inApartment) : []
  const ownerIds = new Set(ownerships.map((o) => o.ownerId))
  const linkedOwners = new Set(state.ownerships.map((o) => o.ownerId))
  const meetings = canView(role, 'meetings') ? state.meetings.filter((m) => inBuilding(m) && (m.status !== 'draft' || isManager)) : []
  const meetingIds = new Set(meetings.map((m) => m.id))
  const transactions = state.transactions.filter(inBuilding)
  const expenses = state.expenses.filter(inBuilding)

  return {
    ...state,
    buildings,
    apartments,
    ownerships,
    // People without any apartment yet are visible to managers, so they can be linked
    owners: state.owners.filter((o) => ownerIds.has(o.id) || (isManager && !linkedOwners.has(o.id))).map((o) => {
      if (isManager) return o
      if (!isPrivate || o.id === user.ownerId) return { ...o, idNumber: undefined }
      return { ...o, idNumber: undefined, vatNumber: undefined, address: undefined, email: '', phone: '' }
    }),
    residents: state.residents.filter((r) => inApartment(r) || (isManager && !r.apartmentId)).map((r) => (isManager ? r
      : { ...r, idNumber: undefined, emergencyContact: undefined, emergencyPhone: undefined, ...(isPrivate && r.id !== user.residentId ? { email: '', phone: '' } : {}) })),
    feeRules: isPrivate ? [] : state.feeRules.filter(inBuilding),
    suppliers: isPrivate ? [] : state.suppliers,
    assessments: seesCharges ? state.assessments.filter(inBuilding) : [],
    assessmentItems: seesCharges ? state.assessmentItems.filter(inApartment) : [],
    payments: seesCharges ? state.payments.filter(inApartment) : [],
    cashAccounts: state.cashAccounts.filter(inBuilding),
    transactions: isPrivate ? summarizeTransactions(transactions) : transactions,
    expenses: isPrivate ? expenses.map(publicExpense) : expenses,
    recurringExpenses: isPrivate ? [] : state.recurringExpenses.filter(inBuilding),
    targetFunds: state.targetFunds.filter(inBuilding),
    meetings: isPrivate
      ? meetings.map((m) => ({ ...m, attendance: m.attendance.map((a) => (apartmentIds.has(a.apartmentId) ? a : { apartmentId: '', idealParts: a.idealParts })) }))
      : meetings,
    votes: role === 'resident' ? [] : state.votes.filter((v) => meetingIds.has(v.meetingId) && (!isPrivate || apartmentIds.has(v.apartmentId))),
    announcements: !canView(role, 'announcements') ? [] : state.announcements
      .filter((a) => inBuilding(a) && (isManager || ((!a.targetRoles.length || a.targetRoles.includes(role)) && (!a.expiresAt || a.expiresAt > now))))
      .map((a) => ({ ...a, readBy: a.readBy.filter((id) => id === user.id) })),
    complaints: !canView(role, 'complaints') ? [] : state.complaints.filter((c) => inBuilding(c) && (!isPrivate || c.reporterId === user.id)),
    documents: state.documents.filter((d) => inBuilding(d) && canReadDocument(role, d.accessLevel)),
    auditLogs: !canView(role, 'audit') ? [] : state.auditLogs.filter((l) => role === 'system_admin' || inBuilding(l))
      .map((l) => (isManager || !PERSONAL.includes(l.entityType) ? l : { ...l, oldValues: undefined, newValues: undefined })),
    users: canEdit(role, 'users') ? state.users : isManager ? state.users.filter((u) => !u.request) : [user],
  }
}

/**
 * Residents see how much came in and went out, but not single payments, which would show who pays.
 * One line per account, kind and month keeps every balance and total correct. Expenses stay separate.
 */
function summarizeTransactions(transactions: Transaction[]): Transaction[] {
  const groups = new Map<string, Transaction>()
  for (const t of transactions) {
    const month = t.date.slice(0, 7)
    const key = [t.cashAccountId, t.type, month, t.targetFundId, t.expenseId].join('|')
    const group = groups.get(key)
    if (group) group.amount += t.amount
    else groups.set(key, {
      id: `sum-${groups.size + 1}`, createdAt: `${month}-01`, updatedAt: `${month}-01`, date: `${month}-01`, cashAccountId: t.cashAccountId, buildingId: t.buildingId,
      type: t.type, amount: t.amount, description: TRANSACTION_TYPE[t.type], expenseId: t.expenseId, targetFundId: t.targetFundId,
    })
  }
  return [...groups.values()]
}

const publicExpense = (e: Expense): Expense =>
  ({ ...e, supplierId: undefined, invoiceNumber: undefined, cancelReason: undefined, recurringId: undefined, description: EXPENSE_CATEGORY[e.category] })
