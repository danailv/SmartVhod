import type { DocumentAccess, UserRole } from '../types/entities'

export type Section =
  | 'dashboard' | 'buildings' | 'apartments' | 'owners' | 'residents' | 'fees' | 'assessments' | 'payments' | 'expenses'
  | 'accounts' | 'funds' | 'meetings' | 'voting' | 'announcements' | 'complaints' | 'documents' | 'reports' | 'audit'
  | 'users' | 'settings' | 'finances' | 'myApartment' | 'myFees' | 'myPayments'

const MANAGE: UserRole[] = ['system_admin', 'property_manager']
const FINANCE: UserRole[] = [...MANAGE, 'cashier']
const STAFF: UserRole[] = [...FINANCE, 'board_member', 'auditor']

/** One table for the menu, the routes and the buttons. Based on the rights matrix in the SRS, section 2.2. */
const ACCESS: Record<Section, { view: UserRole[]; edit: UserRole[] }> = {
  dashboard: { view: STAFF, edit: [] },
  buildings: { view: [...MANAGE, 'board_member', 'auditor'], edit: MANAGE },
  apartments: { view: STAFF, edit: MANAGE },
  owners: { view: STAFF, edit: MANAGE },
  residents: { view: MANAGE, edit: MANAGE },
  fees: { view: STAFF, edit: MANAGE },
  assessments: { view: STAFF, edit: FINANCE },
  payments: { view: STAFF, edit: FINANCE },
  expenses: { view: STAFF, edit: FINANCE },
  accounts: { view: STAFF, edit: FINANCE },
  funds: { view: STAFF, edit: FINANCE },
  meetings: { view: [...MANAGE, 'board_member', 'auditor', 'owner', 'resident'], edit: MANAGE },
  voting: { view: ['owner'], edit: ['owner'] },
  announcements: { view: [...FINANCE, 'board_member', 'owner', 'resident'], edit: MANAGE },
  complaints: { view: [...MANAGE, 'board_member', 'owner', 'resident'], edit: MANAGE },
  documents: { view: [...STAFF, 'owner', 'resident'], edit: MANAGE },
  reports: { view: STAFF, edit: [] },
  audit: { view: [...MANAGE, 'board_member', 'auditor'], edit: [] },
  users: { view: ['system_admin'], edit: ['system_admin'] },
  settings: { view: ['system_admin'], edit: ['system_admin'] },
  finances: { view: ['owner', 'resident'], edit: [] },
  myApartment: { view: ['owner', 'resident'], edit: [] },
  myFees: { view: ['owner'], edit: [] },
  myPayments: { view: ['owner'], edit: [] },
}

export const canView = (role: UserRole, section: Section) => ACCESS[section].view.includes(role)
export const canEdit = (role: UserRole, section: Section) => ACCESS[section].edit.includes(role)

export const homePath = (role: UserRole) => (canView(role, 'dashboard') ? '/dashboard' : '/my-apartment')

const DOCUMENT_ACCESS: Record<DocumentAccess, UserRole[]> = {
  public: [...STAFF, 'owner', 'resident'],
  owners: [...STAFF, 'owner'],
  board: [...MANAGE, 'board_member', 'auditor'],
  management: MANAGE,
}
export const canReadDocument = (role: UserRole, access: DocumentAccess) => DOCUMENT_ACCESS[access].includes(role)
