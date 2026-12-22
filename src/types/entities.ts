export type UserRole =
  | 'system_admin'
  | 'property_manager'
  | 'cashier'
  | 'board_member'
  | 'owner'
  | 'resident'
  | 'auditor'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
  buildingIds?: string[]
  avatarUrl?: string
  phone?: string
  createdAt: string
  updatedAt: string
}

export interface Building {
  id: string
  name: string
  address: string
  city: string
  postalCode: string
  totalFloors: number
  totalEntrances: number
  totalApartments: number
  commonAreas: CommonArea[]
  managerId?: string
  createdAt: string
  updatedAt: string
}

export interface CommonArea {
  id: string
  buildingId: string
  name: string
  description?: string
  area: number
  idealParts: number
  createdAt: string
  updatedAt: string
}

export interface Entrance {
  id: string
  buildingId: string
  name: string
  floorCount: number
  apartmentsPerFloor: number
  createdAt: string
  updatedAt: string
}

export interface Apartment {
  id: string
  buildingId: string
  entranceId: string
  number: string
  floor: number
  area: number
  idealParts: number
  roomCount: number
  type: 'residential' | 'commercial' | 'office' | 'garage' | 'storage'
  status: 'occupied' | 'vacant' | 'renovation'
  ownerIds: string[]
  residentIds: string[]
  createdAt: string
  updatedAt: string
}

export interface Owner {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  address?: string
  idNumber?: string
  vatNumber?: string
  isCompany: boolean
  companyName?: string
  ownerships: Ownership[]
  createdAt: string
  updatedAt: string
}

export interface Ownership {
  id: string
  ownerId: string
  apartmentId: string
  buildingId: string
  idealParts: number
  startDate: string
  endDate?: string
  acquisitionType: 'purchase' | 'inheritance' | 'donation' | 'other'
  documentNumber?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Resident {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  idNumber?: string
  residencyStatus: 'owner' | 'tenant' | 'family' | 'other'
  apartmentId?: string
  buildingId?: string
  moveInDate?: string
  moveOutDate?: string
  emergencyContact?: string
  emergencyPhone?: string
  createdAt: string
  updatedAt: string
}

export interface FeeType {
  id: string
  code: string
  name: string
  description?: string
  category: 'monthly' | 'extraordinary' | 'repair_fund' | 'target_fund' | 'penalty' | 'other'
  defaultCalculationMethod: 'fixed' | 'per_person' | 'ideal_parts' | 'area' | 'hybrid'
  isActive: boolean
  isSystem: boolean
  createdAt: string
  updatedAt: string
}

export interface FeeRule {
  id: string
  buildingId: string
  feeTypeId: string
  calculationMethod: 'fixed' | 'per_person' | 'ideal_parts' | 'area' | 'hybrid'
  fixedAmount?: number
  amountPerPerson?: number
  amountPerIdealPart?: number
  amountPerSqm?: number
  hybridConfig?: HybridCalculationConfig
  isActive: boolean
  validFrom: string
  validTo?: string
  createdAt: string
  updatedAt: string
}

export interface HybridCalculationConfig {
  fixedPortion: number
  idealPartsPortion: number
  areaPortion: number
  perPersonPortion: number
}

export interface Assessment {
  id: string
  buildingId: string
  feeTypeId: string
  feeRuleId: string
  period: string
  periodStart: string
  periodEnd: string
  status: 'draft' | 'published' | 'closed' | 'paid' | 'cancelled'
  totalAmount: number
  amount: number
  balance: number
  paidAmount: number
  items: AssessmentItem[]
  generatedAt: string
  publishedAt?: string
  closedAt?: string
  createdAt: string
  updatedAt: string
}

export interface AssessmentItem {
  id: string
  assessmentId: string
  apartmentId: string
  ownerId: string
  amount: number
  paidAmount: number
  balance: number
  calculationDetails: CalculationDetails
  createdAt: string
  updatedAt: string
}

export interface CalculationDetails {
  method: string
  baseValue: number
  rate: number
  idealParts?: number
  area?: number
  personCount?: number
  fixedAmount?: number
}

export interface Payment {
  id: string
  buildingId: string
  apartmentId?: string
  ownerId: string
  amount: number
  paymentDate: string
  paymentMethod: 'cash' | 'bank_transfer' | 'card' | 'online' | 'other'
  reference?: string
  notes?: string
  status: 'completed' | 'pending' | 'cancelled' | 'storno'
  allocations: PaymentAllocation[]
  cashAccountId: string
  receivedBy: string
  stornoId?: string
  stornoReason?: string
  createdAt: string
  updatedAt: string
}

export interface PaymentAllocation {
  id: string
  paymentId: string
  assessmentItemId: string
  amount: number
  allocatedAt: string
  isManual: boolean
}

export interface CashAccount {
  id: string
  buildingId: string
  name: string
  type: 'cash' | 'bank' | 'maintenance_fund' | 'repair_fund' | 'target_fund'
  currency: 'EUR' | 'BGN'
  iban?: string
  bic?: string
  bankName?: string
  initialBalance: number
  currentBalance: number
  isActive: boolean
  description?: string
  createdAt: string
  updatedAt: string
}

export interface Transaction {
  id: string
  cashAccountId: string
  buildingId: string
  type: 'income' | 'expense' | 'transfer_in' | 'transfer_out'
  amount: number
  date: string
  description: string
  category?: string
  paymentId?: string
  expenseId?: string
  transferId?: string
  counterpartyId?: string
  createdAt: string
  updatedAt: string
}

export interface Expense {
  id: string
  buildingId: string
  supplierId?: string
  cashAccountId: string
  amount: number
  vatAmount: number
  totalAmount: number
  date: string
  dueDate?: string
  category: 'maintenance' | 'repair' | 'utility' | 'insurance' | 'management' | 'legal' | 'other'
  description: string
  invoiceNumber?: string
  invoiceDate?: string
  status: 'pending' | 'approved' | 'paid' | 'cancelled'
  paymentId?: string
  recurringExpenseId?: string
  attachments: string[]
  createdAt: string
  updatedAt: string
}

export interface Supplier {
  id: string
  name: string
  vatNumber?: string
  address?: string
  phone?: string
  email?: string
  contactPerson?: string
  bankAccount?: string
  paymentTerms?: number
  category?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface RecurringExpense {
  id: string
  buildingId: string
  supplierId?: string
  cashAccountId: string
  name: string
  amount: number
  vatAmount: number
  frequency: 'monthly' | 'quarterly' | 'semi_annual' | 'annual'
  startDate: string
  endDate?: string
  category: string
  description: string
  autoGenerate: boolean
  nextGenerationDate: string
  createdAt: string
  updatedAt: string
}

export interface Meeting {
  id: string
  buildingId: string
  title: string
  description?: string
  meetingType: 'ordinary' | 'extraordinary'
  status: 'draft' | 'published' | 'in_progress' | 'completed' | 'cancelled'
  scheduledAt: string
  location?: string
  quorumRule: QuorumRule
  agendaItems: AgendaItem[]
  attendance: Attendance[]
  proxies: Proxy[]
  decisions: Decision[]
  protocol?: string
  protocolGeneratedAt?: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface QuorumRule {
  type: 'simple_majority' | 'two_thirds' | 'absolute_majority' | 'custom_percentage'
  customPercentage?: number
  requireOwnerPresence: boolean
  countProxies: boolean
}

export interface AgendaItem {
  id: string
  meetingId: string
  order: number
  title: string
  description?: string
  type: 'info' | 'discussion' | 'vote'
  votingOptions?: VotingOption[]
  votingResult?: VotingResult
  createdAt: string
  updatedAt: string
}

export interface VotingOption {
  id: string
  agendaItemId: string
  text: string
  order: number
}

export interface VotingResult {
  optionId: string
  votesFor: number
  votesAgainst: number
  votesAbstain: number
  totalIdealParts: number
  passed: boolean
}

export interface Attendance {
  id: string
  meetingId: string
  ownerId: string
  apartmentId: string
  idealParts: number
  isProxy: boolean
  proxyHolderId?: string
  attendedAt: string
  leftAt?: string
}

export interface Proxy {
  id: string
  meetingId: string
  grantorId: string
  holderId: string
  apartmentId: string
  idealParts: number
  scope: 'all' | 'specific_items'
  specificItemIds?: string[]
  documentNumber?: string
  grantedAt: string
}

export interface Decision {
  id: string
  meetingId: string
  agendaItemId: string
  title: string
  description: string
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  assignedTo?: string
  dueDate?: string
  completedAt?: string
  createdAt: string
  updatedAt: string
}

export interface Announcement {
  id: string
  buildingId?: string
  title: string
  content: string
  type: 'info' | 'warning' | 'urgent' | 'meeting' | 'payment' | 'maintenance'
  authorId: string
  authorRole: UserRole
  targetRoles: UserRole[]
  targetBuildingIds?: string[]
  targetApartmentIds?: string[]
  isPinned: boolean
  publishAt: string
  expiresAt?: string
  attachments: string[]
  readBy: string[]
  createdAt: string
  updatedAt: string
}

export interface Complaint {
  id: string
  buildingId: string
  apartmentId?: string
  reporterId: string
  reporterType: 'owner' | 'resident' | 'tenant'
  title: string
  description: string
  category: 'noise' | 'cleanliness' | 'maintenance' | 'safety' | 'parking' | 'other'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'open' | 'in_progress' | 'resolved' | 'closed' | 'rejected'
  assignedTo?: string
  resolution?: string
  resolvedAt?: string
  attachments: string[]
  createdAt: string
  updatedAt: string
}

export interface Document {
  id: string
  buildingId?: string
  apartmentId?: string
  title: string
  description?: string
  category: 'protocol' | 'contract' | 'invoice' | 'act' | 'correspondence' | 'legal' | 'technical' | 'other'
  fileName: string
  fileSize: number
  mimeType: string
  fileUrl: string
  uploadedBy: string
  accessLevel: 'public' | 'owners' | 'board' | 'management' | 'admin'
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface AuditLog {
  id: string
  userId: string
  userName: string
  userRole: UserRole
  action: 'create' | 'read' | 'update' | 'delete' | 'login' | 'logout' | 'export' | 'print' | 'storno' | 'payment' | 'assessment'
  entityType: string
  entityId: string
  entityName?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  buildingId?: string
  createdAt: string
}

export interface TargetFund {
  id: string
  buildingId: string
  name: string
  description?: string
  targetAmount: number
  currentAmount: number
  startDate: string
  targetDate?: string
  isActive: boolean
  cashAccountId: string
  createdAt: string
  updatedAt: string
}

export interface FinancialReport {
  id: string
  buildingId: string
  type: 'monthly' | 'quarterly' | 'annual' | 'custom'
  periodStart: string
  periodEnd: string
  title: string
  data: Record<string, unknown>
  generatedBy: string
  generatedAt: string
  format: 'pdf' | 'excel' | 'html'
}