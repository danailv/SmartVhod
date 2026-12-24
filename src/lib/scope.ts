import type { AppState, User } from '../types/entities'
import { canEdit, canReadDocument } from './permissions'
import { userApartments, userBuildings } from './selectors'

/** The part of the data this user may see. Pages read only from this, so no page can show foreign records. */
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

  const ownerships = state.ownerships.filter(inApartment)
  const ownerIds = new Set(ownerships.map((o) => o.ownerId))
  const linkedOwners = new Set(state.ownerships.map((o) => o.ownerId))
  const meetings = state.meetings.filter((m) => inBuilding(m) && (m.status !== 'draft' || isManager))
  const meetingIds = new Set(meetings.map((m) => m.id))

  return {
    ...state,
    buildings,
    apartments,
    ownerships,
    meetings,
    entrances: state.entrances.filter(inBuilding),
    // People without any apartment yet are visible to managers, so they can be linked
    owners: state.owners.filter((o) => ownerIds.has(o.id) || (isManager && !linkedOwners.has(o.id))),
    residents: state.residents.filter((r) => inApartment(r) || (isManager && !r.apartmentId)),
    feeRules: state.feeRules.filter(inBuilding),
    assessments: state.assessments.filter(inBuilding),
    assessmentItems: state.assessmentItems.filter(inApartment),
    payments: state.payments.filter(inApartment),
    cashAccounts: state.cashAccounts.filter(inBuilding),
    transactions: state.transactions.filter(inBuilding),
    expenses: state.expenses.filter(inBuilding),
    targetFunds: state.targetFunds.filter(inBuilding),
    votes: state.votes.filter((v) => meetingIds.has(v.meetingId) && (!isPrivate || apartmentIds.has(v.apartmentId))),
    announcements: state.announcements.filter((a) =>
      inBuilding(a) && (isManager || ((!a.targetRoles.length || a.targetRoles.includes(role)) && (!a.expiresAt || a.expiresAt > now)))),
    complaints: state.complaints.filter((c) => inBuilding(c) && (!isPrivate || c.reporterId === user.id)),
    documents: state.documents.filter((d) => inBuilding(d) && canReadDocument(role, d.accessLevel)),
    auditLogs: state.auditLogs.filter((l) => role === 'system_admin' || inBuilding(l)),
    users: isManager ? state.users : [user],
  }
}
