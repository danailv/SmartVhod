/** All money is stored as integer euro cents. All dates are ISO strings. */

export type UserRole =
  | 'system_admin'
  | 'property_manager'
  | 'cashier'
  | 'board_member'
  | 'owner'
  | 'resident'
  | 'auditor'

interface Base {
  id: string
  createdAt: string
  updatedAt: string
}

export interface User extends Base {
  email: string
  name: string
  phone?: string
  role: UserRole
  /** Buildings the user works with. For owners and residents access follows their apartments. */
  buildingIds: string[]
  ownerId?: string
  residentId?: string
  isActive: boolean
  /** When the owner last looked at the fees. Newer ones are announced. */
  feesSeenAt?: string
  /** Set when the user does not want emails */
  noEmails?: boolean
  /** Id of the login in Supabase */
  authId?: string
  /** Set while the user still has the temporary password */
  mustChangePassword?: boolean
  /** Set while someone who signed up waits for the administrator. They see no data until then. */
  request?: { role: 'owner' | 'resident'; apartment: string; /** By Google */ emailConfirmed?: boolean }
}

export interface Building extends Base {
  name: string
  address: string
  city: string
  postalCode: string
  totalFloors: number
  managerId?: string
}

export type ApartmentType = 'residential' | 'commercial' | 'office' | 'garage' | 'storage'
export type ApartmentStatus = 'occupied' | 'vacant' | 'renovation'

export interface Apartment extends Base {
  buildingId: string
  number: string
  floor: number
  area: number
  /** Percent of the building's common parts, e.g. 3.3838. Empty until someone enters or calculates it. */
  idealParts?: number
  /** How many people live there. Empty means that the registered residents are counted. */
  people?: number
  dogs?: number
  type: ApartmentType
  status: ApartmentStatus
}

export interface Owner extends Base {
  firstName: string
  lastName: string
  email: string
  phone: string
  address?: string
  idNumber?: string
  vatNumber?: string
  isCompany: boolean
  companyName?: string
}

export type AcquisitionType = 'purchase' | 'inheritance' | 'donation' | 'other'

/** Links owners to apartments. Ended ownerships keep their endDate as history. */
export interface Ownership extends Base {
  ownerId: string
  apartmentId: string
  /** Percent of the apartment that belongs to this owner */
  share: number
  startDate: string
  endDate?: string
  acquisitionType: AcquisitionType
  documentNumber?: string
}

export type ResidencyStatus = 'owner' | 'tenant' | 'family' | 'other'

export interface Resident extends Base {
  firstName: string
  lastName: string
  email: string
  phone: string
  idNumber?: string
  residencyStatus: ResidencyStatus
  apartmentId?: string
  moveInDate?: string
  moveOutDate?: string
  emergencyContact?: string
  emergencyPhone?: string
}

export type FeeCategory = 'monthly' | 'extraordinary' | 'repair_fund' | 'target_fund' | 'penalty' | 'other'
/** 'split' shares one total between the apartments, the others have a price */
export type CalculationMethod = 'fixed' | 'per_person' | 'ideal_parts' | 'area' | 'split' | 'hybrid'
export type Distribution = 'equal' | 'ideal_parts' | 'area' | 'per_person'
/** A total in cents and what each apartment's share depends on */
export interface Split { total: number; by: Distribution }

export interface FeeType extends Base {
  code: string
  name: string
  description?: string
  category: FeeCategory
  defaultCalculationMethod: CalculationMethod
  isActive: boolean
}

/** Rates in cents. Only those used by the calculation method matter. */
export interface FeeRates {
  /** per apartment */
  fixedAmount: number
  /** per resident */
  amountPerPerson: number
  /** per dog, together with the amount per resident. Missing in older rules. */
  amountPerDog?: number
  /** per 1% ideal parts */
  amountPerIdealPart: number
  /** per square metre */
  amountPerSqm: number
}

/** The price of a fee */
export interface FeeRule extends Base, FeeRates {
  buildingId: string
  feeTypeId: string
  calculationMethod: CalculationMethod
  split?: Split
  isActive: boolean
  /** The next month to charge on its own, e.g. '2026-02'. Empty when a person has to send it. */
  nextPeriod?: string
}

export interface Assessment extends Base {
  buildingId: string
  feeTypeId: string
  /** YYYY-MM */
  period: string
  dueDate: string
  status: 'published' | 'cancelled'
  /** How the amounts were calculated at the time, kept for later checks */
  formula: string
}

export interface AssessmentItem extends Base {
  assessmentId: string
  apartmentId: string
  amount: number
}

export type PaymentMethod = 'cash' | 'bank_transfer' | 'card' | 'other'

export interface PaymentAllocation {
  assessmentItemId: string
  amount: number
}

/** Whatever is not allocated to a charge is the apartment's credit. */
export interface Payment extends Base {
  number: string
  buildingId: string
  apartmentId: string
  payerName: string
  amount: number
  paymentDate: string
  paymentMethod: PaymentMethod
  reference?: string
  status: 'completed' | 'storno'
  allocations: PaymentAllocation[]
  cashAccountId: string
  receivedBy: string
  stornoReason?: string
  stornoAt?: string
}

export type CashAccountType = 'cash' | 'bank' | 'maintenance_fund' | 'repair_fund' | 'target_fund'

export interface CashAccount extends Base {
  buildingId: string
  name: string
  type: CashAccountType
  iban?: string
  bankName?: string
  initialBalance: number
  isActive: boolean
}

export type TransactionType =
  | 'income'
  | 'income_reversal'
  | 'expense'
  | 'expense_reversal'
  | 'transfer_in'
  | 'transfer_out'
  | 'adjustment'

export interface Transaction extends Base {
  cashAccountId: string
  buildingId: string
  type: TransactionType
  /** Always positive, except for adjustments which carry their sign */
  amount: number
  date: string
  description: string
  paymentId?: string
  expenseId?: string
  transferId?: string
  targetFundId?: string
}

export type ExpenseCategory =
  | 'maintenance'
  | 'cleaning'
  | 'elevator'
  | 'repair'
  | 'utility'
  | 'insurance'
  | 'management'
  | 'legal'
  | 'other'

export interface Expense extends Base {
  number: string
  buildingId: string
  supplierId?: string
  cashAccountId: string
  amount: number
  vatAmount: number
  totalAmount: number
  date: string
  dueDate?: string
  category: ExpenseCategory
  description: string
  invoiceNumber?: string
  status: 'pending' | 'paid' | 'cancelled'
  paidAt?: string
  cancelReason?: string
  /** The monthly expense it belongs to */
  recurringId?: string
}

/** An expense entered once and added again every month. Removing it keeps the expenses it has already added. */
export interface RecurringExpense extends Base {
  buildingId: string
  supplierId?: string
  cashAccountId: string
  amount: number
  vatAmount: number
  category: ExpenseCategory
  description: string
  /** Day of the month until which it has to be paid */
  dueDay?: number
  /** The next month to add, e.g. '2026-02' */
  nextPeriod: string
}

export interface Supplier extends Base {
  name: string
  vatNumber?: string
  phone?: string
  email?: string
  contactPerson?: string
}

export interface TargetFund extends Base {
  buildingId: string
  name: string
  description?: string
  targetAmount: number
  /** Collected before the fund was entered in the system */
  initialAmount: number
  targetDate?: string
  isActive: boolean
  cashAccountId: string
}

export type QuorumType = 'simple_majority' | 'two_thirds' | 'custom'

export interface QuorumRule {
  type: QuorumType
  customPercentage?: number
}

/** half_represented: over 50% of those present; the others are measured against the whole building */
export type MajorityRule = 'half_represented' | 'half_total' | 'two_thirds_total'

export interface AgendaItem {
  id: string
  title: string
  description?: string
  type: 'info' | 'vote'
  majority: MajorityRule
}

export interface Attendance {
  apartmentId: string
  idealParts: number
  /** Name of the authorised person, when the owner is represented */
  proxyName?: string
  /** Registered by voting online */
  online?: boolean
}

export interface Decision {
  id: string
  agendaItemId: string
  title: string
  passed: boolean
  status: 'pending' | 'completed'
}

export type MeetingStatus = 'draft' | 'published' | 'in_progress' | 'completed' | 'cancelled'

export interface Meeting extends Base {
  buildingId: string
  title: string
  description?: string
  meetingType: 'ordinary' | 'extraordinary'
  status: MeetingStatus
  scheduledAt: string
  location: string
  quorumRule: QuorumRule
  agendaItems: AgendaItem[]
  attendance: Attendance[]
  decisions: Decision[]
  notes?: string
  completedAt?: string
}

export type VoteChoice = 'for' | 'against' | 'abstain'

/** One vote per apartment and agenda item, weighted by ideal parts */
export interface Vote extends Base {
  meetingId: string
  agendaItemId: string
  apartmentId: string
  idealParts: number
  choice: VoteChoice
  castBy: string
}

export type AnnouncementType = 'info' | 'warning' | 'urgent' | 'meeting' | 'payment' | 'maintenance'

export interface Announcement extends Base {
  buildingId: string
  title: string
  content: string
  type: AnnouncementType
  authorName: string
  /** Empty means everyone */
  targetRoles: UserRole[]
  isPinned: boolean
  publishAt: string
  expiresAt?: string
  readBy: string[]
}

export type ComplaintCategory = 'noise' | 'cleanliness' | 'maintenance' | 'safety' | 'parking' | 'other'
export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent'
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved' | 'rejected'

export interface Complaint extends Base {
  buildingId: string
  apartmentId?: string
  reporterId: string
  reporterName: string
  title: string
  description: string
  category: ComplaintCategory
  priority: ComplaintPriority
  status: ComplaintStatus
  resolution?: string
  resolvedAt?: string
}

export type DocumentCategory = 'protocol' | 'contract' | 'invoice' | 'act' | 'correspondence' | 'legal' | 'technical' | 'other'
export type DocumentAccess = 'public' | 'owners' | 'board' | 'management'

export interface Document extends Base {
  buildingId: string
  title: string
  description?: string
  category: DocumentCategory
  accessLevel: DocumentAccess
  fileName: string
  fileSize: number
  uploadedBy: string
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'cancel'
  | 'storno'
  | 'payment'
  | 'assessment'
  | 'transfer'
  | 'vote'
  | 'login'
  | 'logout'

export type AuditEntity = keyof AppState | 'session'

export interface AuditLog extends Base {
  userId: string
  userName: string
  userRole: UserRole
  action: AuditAction
  entityType: AuditEntity
  entityId: string
  entityName: string
  buildingId?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
}

export interface AppState {
  users: User[]
  buildings: Building[]
  apartments: Apartment[]
  owners: Owner[]
  ownerships: Ownership[]
  residents: Resident[]
  feeTypes: FeeType[]
  feeRules: FeeRule[]
  assessments: Assessment[]
  assessmentItems: AssessmentItem[]
  payments: Payment[]
  cashAccounts: CashAccount[]
  transactions: Transaction[]
  expenses: Expense[]
  recurringExpenses: RecurringExpense[]
  suppliers: Supplier[]
  targetFunds: TargetFund[]
  meetings: Meeting[]
  votes: Vote[]
  announcements: Announcement[]
  complaints: Complaint[]
  documents: Document[]
  auditLogs: AuditLog[]
}

export type EntityKey = keyof AppState
export type Row<K extends EntityKey> = AppState[K][number]
export type NewRow<K extends EntityKey> = Omit<Row<K>, keyof Base>
