import type {
  User,
  Building,
  CommonArea,
  Entrance,
  Apartment,
  Owner,
  Ownership,
  Resident,
  FeeType,
  FeeRule,
  Assessment,
  AssessmentItem,
  Payment,
  PaymentAllocation,
  CashAccount,
  Transaction,
  Expense,
  Supplier,
  RecurringExpense,
  Meeting,
  AgendaItem,
  Attendance,
  Proxy,
  Decision,
  Announcement,
  Complaint,
  Document,
  AuditLog,
  TargetFund,
  FinancialReport,
} from '../types/entities'
import { generateId, formatDate } from './utils'

const STORAGE_KEY = 'smartvhod-data'
const VERSION_KEY = 'smartvhod-version'
const CURRENT_VERSION = 1

interface StoredData {
  version: number
  users: User[]
  buildings: Building[]
  commonAreas: CommonArea[]
  entrances: Entrance[]
  apartments: Apartment[]
  owners: Owner[]
  ownerships: Ownership[]
  residents: Resident[]
  feeTypes: FeeType[]
  feeRules: FeeRule[]
  assessments: Assessment[]
  assessmentItems: AssessmentItem[]
  payments: Payment[]
  paymentAllocations: PaymentAllocation[]
  cashAccounts: CashAccount[]
  transactions: Transaction[]
  expenses: Expense[]
  suppliers: Supplier[]
  recurringExpenses: RecurringExpense[]
  meetings: Meeting[]
  agendaItems: AgendaItem[]
  attendances: Attendance[]
  proxies: Proxy[]
  decisions: Decision[]
  announcements: Announcement[]
  complaints: Complaint[]
  documents: Document[]
  auditLogs: AuditLog[]
  targetFunds: TargetFund[]
  financialReports: FinancialReport[]
  [key: string]: unknown
}

type EntityKey = keyof Omit<StoredData, 'version'>

class DataService {
  private data: StoredData | null = null
  private listeners: Map<EntityKey, Set<() => void>> = new Map()
  private initialized = false

  private getDefaultData(): StoredData {
    return {
      version: CURRENT_VERSION,
      users: [],
      buildings: [],
      commonAreas: [],
      entrances: [],
      apartments: [],
      owners: [],
      ownerships: [],
      residents: [],
      feeTypes: [],
      feeRules: [],
      assessments: [],
      assessmentItems: [],
      payments: [],
      paymentAllocations: [],
      cashAccounts: [],
      transactions: [],
      expenses: [],
      suppliers: [],
      recurringExpenses: [],
      meetings: [],
      agendaItems: [],
      attendances: [],
      proxies: [],
      decisions: [],
      announcements: [],
      complaints: [],
      documents: [],
      auditLogs: [],
      targetFunds: [],
      financialReports: [],
    }
  }

  private loadFromStorage(): StoredData {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      const version = localStorage.getItem(VERSION_KEY)

      if (stored && version && parseInt(version) === CURRENT_VERSION) {
        return JSON.parse(stored)
      }
    } catch (e) {
      console.warn('Failed to load data from localStorage:', e)
    }
    return this.getDefaultData()
  }

  private saveToStorage(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data))
      localStorage.setItem(VERSION_KEY, CURRENT_VERSION.toString())
    } catch (e) {
      console.error('Failed to save data to localStorage:', e)
    }
  }

  private notify(entity: EntityKey): void {
    const entityListeners = this.listeners.get(entity)
    if (entityListeners) {
      entityListeners.forEach((callback) => callback())
    }
  }

  initialize(): void {
    if (this.initialized) return
    this.data = this.loadFromStorage()

    if (this.data.users.length === 0) {
      this.seedInitialData()
    }
    this.initialized = true
  }

  getAllData(): Omit<StoredData, 'version'> {
    this.initialize()
    const { version, ...data } = this.data!
    return data
  }

  reset(): void {
    this.data = this.getDefaultData()
    this.seedInitialData()
    this.saveToStorage()
    this.notifyAll()
  }

  private notifyAll(): void {
    this.listeners.forEach((callbacks) => {
      callbacks.forEach((callback) => callback())
    })
  }

  subscribe(entity: EntityKey, callback: () => void): () => void {
    if (!this.listeners.has(entity)) {
      this.listeners.set(entity, new Set())
    }
    this.listeners.get(entity)!.add(callback)
    return () => {
      this.listeners.get(entity)?.delete(callback)
    }
  }

  private getArray<T>(entity: EntityKey): T[] {
    return (this.data?.[entity] as T[]) || []
  }

  private setArray<T>(entity: EntityKey, array: T[]): void {
    if (this.data) {
      ;(this.data as Record<string, unknown>)[entity] = array
      this.saveToStorage()
      this.notify(entity)
    }
  }

  private add<T extends { id: string }>(entity: EntityKey, item: T): T {
    const array = this.getArray<T>(entity)
    array.push(item)
    this.setArray(entity, array)
    return item
  }

  private update<T extends { id: string }>(entity: EntityKey, id: string, updates: Partial<T>): T {
    const array = this.getArray<T>(entity)
    const index = array.findIndex((item: T) => item.id === id)
    if (index === -1) throw new Error(`Entity with id ${id} not found in ${entity}`)
    const updated = { ...array[index], ...updates, updatedAt: formatDate(new Date()) } as unknown as T
    array[index] = updated
    this.setArray(entity, array)
    return updated
  }

  private updateEntity<T extends { id: string }>(entity: EntityKey, id: string, updates: Partial<T>): T {
    return this.update(entity, id, updates)
  }

  private remove<T extends { id: string }>(entity: EntityKey, id: string): boolean {
    const array = this.getArray<T>(entity)
    const index = array.findIndex((item) => item.id === id)
    if (index === -1) return false
    array.splice(index, 1)
    this.setArray(entity, array)
    return true
  }

  private find<T extends { id: string }>(entity: EntityKey, id: string): T | undefined {
    return this.getArray<T>(entity).find((item) => item.id === id)
  }

  private filter<T>(entity: EntityKey, predicate: (item: T) => boolean): T[] {
    return this.getArray<T>(entity).filter(predicate)
  }

  private filterOne<T>(entity: EntityKey, predicate: (item: T) => boolean): T | undefined {
    return this.getArray<T>(entity).find(predicate)
  }

  // Users
  getUsers(): User[] {
    return this.getArray<User>('users')
  }
  getUser(id: string): User | undefined {
    return this.find<User>('users', id)
  }
  getUserByEmail(email: string): User | undefined {
    return this.filterOne<User>('users', (u) => u.email === email)
  }
  createUser(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): User {
    const now = formatDate(new Date())
    return this.add('users', { ...user, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateUser(id: string, updates: Partial<User>): User {
    return this.updateEntity('users', id, updates)
  }
  deleteUser(id: string): boolean {
    return this.remove('users', id)
  }

  // Buildings
  getBuildings(): Building[] {
    return this.getArray<Building>('buildings')
  }
  getBuilding(id: string): Building | undefined {
    return this.find<Building>('buildings', id)
  }
  getBuildingsByManager(managerId: string): Building[] {
    return this.filter<Building>('buildings', (b) => b.managerId === managerId)
  }
  createBuilding(building: Omit<Building, 'id' | 'createdAt' | 'updatedAt'>): Building {
    const now = formatDate(new Date())
    return this.add('buildings', { ...building, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateBuilding(id: string, updates: Partial<Building>): Building {
    return this.updateEntity('buildings', id, updates)
  }
  deleteBuilding(id: string): boolean {
    return this.remove('buildings', id)
  }

  // Common Areas
  getCommonAreas(): CommonArea[] {
    return this.getArray<CommonArea>('commonAreas')
  }
  getCommonAreasByBuilding(buildingId: string): CommonArea[] {
    return this.filter<CommonArea>('commonAreas', (ca) => ca.buildingId === buildingId)
  }
  createCommonArea(ca: Omit<CommonArea, 'id' | 'createdAt' | 'updatedAt'>): CommonArea {
    const now = formatDate(new Date())
    return this.add('commonAreas', { ...ca, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateCommonArea(id: string, updates: Partial<CommonArea>): CommonArea {
    return this.updateEntity('commonAreas', id, updates)
  }
  deleteCommonArea(id: string): boolean {
    return this.remove('commonAreas', id)
  }

  // Entrances
  getEntrances(): Entrance[] {
    return this.getArray<Entrance>('entrances')
  }
  getEntrancesByBuilding(buildingId: string): Entrance[] {
    return this.filter<Entrance>('entrances', (e) => e.buildingId === buildingId)
  }
  createEntrance(entrance: Omit<Entrance, 'id' | 'createdAt' | 'updatedAt'>): Entrance {
    const now = formatDate(new Date())
    return this.add('entrances', { ...entrance, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateEntrance(id: string, updates: Partial<Entrance>): Entrance {
    return this.updateEntity('entrances', id, updates)
  }
  deleteEntrance(id: string): boolean {
    return this.remove('entrances', id)
  }

  // Apartments
  getApartments(): Apartment[] {
    return this.getArray<Apartment>('apartments')
  }
  getApartment(id: string): Apartment | undefined {
    return this.find<Apartment>('apartments', id)
  }
  getApartmentsByBuilding(buildingId: string): Apartment[] {
    return this.filter<Apartment>('apartments', (a) => a.buildingId === buildingId)
  }
  getApartmentsByOwner(ownerId: string): Apartment[] {
    return this.filter<Apartment>('apartments', (a) => a.ownerIds.includes(ownerId))
  }
  getApartmentsByResident(residentId: string): Apartment[] {
    return this.filter<Apartment>('apartments', (a) => a.residentIds.includes(residentId))
  }
  createApartment(apartment: Omit<Apartment, 'id' | 'createdAt' | 'updatedAt'>): Apartment {
    const now = formatDate(new Date())
    return this.add('apartments', { ...apartment, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateApartment(id: string, updates: Partial<Apartment>): Apartment {
    return this.updateEntity('apartments', id, updates)
  }
  deleteApartment(id: string): boolean {
    return this.remove('apartments', id)
  }

  // Owners
  getOwners(): Owner[] {
    return this.getArray<Owner>('owners')
  }
  getOwner(id: string): Owner | undefined {
    return this.find<Owner>('owners', id)
  }
  getOwnerByEmail(email: string): Owner | undefined {
    return this.filterOne<Owner>('owners', (o) => o.email === email)
  }
  createOwner(owner: Omit<Owner, 'id' | 'createdAt' | 'updatedAt'>): Owner {
    const now = formatDate(new Date())
    return this.add('owners', { ...owner, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateOwner(id: string, updates: Partial<Owner>): Owner {
    return this.updateEntity('owners', id, updates)
  }
  deleteOwner(id: string): boolean {
    return this.remove('owners', id)
  }

  // Ownerships
  getOwnerships(): Ownership[] {
    return this.getArray<Ownership>('ownerships')
  }
  getOwnershipsByOwner(ownerId: string): Ownership[] {
    return this.filter<Ownership>('ownerships', (o) => o.ownerId === ownerId)
  }
  getOwnershipsByApartment(apartmentId: string): Ownership[] {
    return this.filter<Ownership>('ownerships', (o) => o.apartmentId === apartmentId)
  }
  getOwnershipsByBuilding(buildingId: string): Ownership[] {
    return this.filter<Ownership>('ownerships', (o) => o.buildingId === buildingId)
  }
  getActiveOwnershipsByApartment(apartmentId: string): Ownership[] {
    return this.filter<Ownership>(
      'ownerships',
      (o) => o.apartmentId === apartmentId && o.isActive
    )
  }
  createOwnership(ownership: Omit<Ownership, 'id' | 'createdAt' | 'updatedAt'>): Ownership {
    const now = formatDate(new Date())
    return this.add('ownerships', { ...ownership, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateOwnership(id: string, updates: Partial<Ownership>): Ownership {
    return this.updateEntity('ownerships', id, updates)
  }
  deleteOwnership(id: string): boolean {
    return this.remove('ownerships', id)
  }

  // Residents
  getResidents(): Resident[] {
    return this.getArray<Resident>('residents')
  }
  getResident(id: string): Resident | undefined {
    return this.find<Resident>('residents', id)
  }
  getResidentByEmail(email: string): Resident | undefined {
    return this.filterOne<Resident>('residents', (r) => r.email === email)
  }
  getResidentsByApartment(apartmentId: string): Resident[] {
    return this.filter<Resident>('residents', (r) => r.apartmentId === apartmentId)
  }
  getResidentsByBuilding(buildingId: string): Resident[] {
    return this.filter<Resident>('residents', (r) => r.buildingId === buildingId)
  }
  createResident(resident: Omit<Resident, 'id' | 'createdAt' | 'updatedAt'>): Resident {
    const now = formatDate(new Date())
    return this.add('residents', { ...resident, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateResident(id: string, updates: Partial<Resident>): Resident {
    return this.updateEntity('residents', id, updates)
  }
  deleteResident(id: string): boolean {
    return this.remove('residents', id)
  }

  // Fee Types
  getFeeTypes(): FeeType[] {
    return this.getArray<FeeType>('feeTypes')
  }
  getFeeType(id: string): FeeType | undefined {
    return this.find<FeeType>('feeTypes', id)
  }
  createFeeType(feeType: Omit<FeeType, 'id' | 'createdAt' | 'updatedAt'>): FeeType {
    const now = formatDate(new Date())
    return this.add('feeTypes', { ...feeType, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateFeeType(id: string, updates: Partial<FeeType>): FeeType {
    return this.updateEntity('feeTypes', id, updates)
  }
  deleteFeeType(id: string): boolean {
    return this.remove('feeTypes', id)
  }

  // Fee Rules
  getFeeRules(): FeeRule[] {
    return this.getArray<FeeRule>('feeRules')
  }
  getFeeRulesByBuilding(buildingId: string): FeeRule[] {
    return this.filter<FeeRule>('feeRules', (fr) => fr.buildingId === buildingId)
  }
  getFeeRule(id: string): FeeRule | undefined {
    return this.find<FeeRule>('feeRules', id)
  }
  createFeeRule(feeRule: Omit<FeeRule, 'id' | 'createdAt' | 'updatedAt'>): FeeRule {
    const now = formatDate(new Date())
    return this.add('feeRules', { ...feeRule, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateFeeRule(id: string, updates: Partial<FeeRule>): FeeRule {
    return this.updateEntity('feeRules', id, updates)
  }
  deleteFeeRule(id: string): boolean {
    return this.remove('feeRules', id)
  }

  // Assessments
  getAssessments(): Assessment[] {
    return this.getArray<Assessment>('assessments')
  }
  getAssessmentsByBuilding(buildingId: string): Assessment[] {
    return this.filter<Assessment>('assessments', (a) => a.buildingId === buildingId)
  }
  getAssessment(id: string): Assessment | undefined {
    return this.find<Assessment>('assessments', id)
  }
  createAssessment(assessment: Omit<Assessment, 'id' | 'createdAt' | 'updatedAt'>): Assessment {
    const now = formatDate(new Date())
    return this.add('assessments', { ...assessment, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateAssessment(id: string, updates: Partial<Assessment>): Assessment {
    return this.updateEntity('assessments', id, updates)
  }
  deleteAssessment(id: string): boolean {
    return this.remove('assessments', id)
  }

  // Assessment Items
  getAssessmentItems(): AssessmentItem[] {
    return this.getArray<AssessmentItem>('assessmentItems')
  }
  getAssessmentItemsByAssessment(assessmentId: string): AssessmentItem[] {
    return this.filter<AssessmentItem>('assessmentItems', (ai) => ai.assessmentId === assessmentId)
  }
  getAssessmentItemsByApartment(apartmentId: string): AssessmentItem[] {
    return this.filter<AssessmentItem>('assessmentItems', (ai) => ai.apartmentId === apartmentId)
  }
  getAssessmentItemsByOwner(ownerId: string): AssessmentItem[] {
    return this.filter<AssessmentItem>('assessmentItems', (ai) => ai.ownerId === ownerId)
  }
  createAssessmentItem(item: Omit<AssessmentItem, 'id' | 'createdAt' | 'updatedAt'>): AssessmentItem {
    const now = formatDate(new Date())
    return this.add('assessmentItems', { ...item, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateAssessmentItem(id: string, updates: Partial<AssessmentItem>): AssessmentItem {
    return this.updateEntity('assessmentItems', id, updates)
  }
  deleteAssessmentItem(id: string): boolean {
    return this.remove('assessmentItems', id)
  }

  // Payments
  getPayments(): Payment[] {
    return this.getArray<Payment>('payments')
  }
  getPaymentsByBuilding(buildingId: string): Payment[] {
    return this.filter<Payment>('payments', (p) => p.buildingId === buildingId)
  }
  getPaymentsByApartment(apartmentId: string): Payment[] {
    return this.filter<Payment>('payments', (p) => p.apartmentId === apartmentId)
  }
  getPaymentsByOwner(ownerId: string): Payment[] {
    return this.filter<Payment>('payments', (p) => p.ownerId === ownerId)
  }
  getPayment(id: string): Payment | undefined {
    return this.find<Payment>('payments', id)
  }
  createPayment(payment: Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>): Payment {
    const now = formatDate(new Date())
    return this.add('payments', { ...payment, id: generateId(), createdAt: now, updatedAt: now })
  }
  updatePayment(id: string, updates: Partial<Payment>): Payment {
    return this.updateEntity('payments', id, updates)
  }
  deletePayment(id: string): boolean {
    return this.remove('payments', id)
  }

  // Payment Allocations
  getPaymentAllocations(): PaymentAllocation[] {
    return this.getArray<PaymentAllocation>('paymentAllocations')
  }
  getPaymentAllocationsByPayment(paymentId: string): PaymentAllocation[] {
    return this.filter<PaymentAllocation>('paymentAllocations', (pa) => pa.paymentId === paymentId)
  }
  getPaymentAllocationsByAssessmentItem(assessmentItemId: string): PaymentAllocation[] {
    return this.filter<PaymentAllocation>('paymentAllocations', (pa) => pa.assessmentItemId === assessmentItemId)
  }
  createPaymentAllocation(allocation: Omit<PaymentAllocation, 'id' | 'createdAt' | 'updatedAt'>): PaymentAllocation {
    const now = formatDate(new Date())
    return this.add('paymentAllocations', { ...allocation, id: generateId(), createdAt: now, updatedAt: now })
  }
  updatePaymentAllocation(id: string, updates: Partial<PaymentAllocation>): PaymentAllocation {
    return this.updateEntity('paymentAllocations', id, updates)
  }
  deletePaymentAllocation(id: string): boolean {
    return this.remove('paymentAllocations', id)
  }

  // Cash Accounts
  getCashAccounts(): CashAccount[] {
    return this.getArray<CashAccount>('cashAccounts')
  }
  getCashAccountsByBuilding(buildingId: string): CashAccount[] {
    return this.filter<CashAccount>('cashAccounts', (ca) => ca.buildingId === buildingId)
  }
  getCashAccount(id: string): CashAccount | undefined {
    return this.find<CashAccount>('cashAccounts', id)
  }
  createCashAccount(account: Omit<CashAccount, 'id' | 'createdAt' | 'updatedAt'>): CashAccount {
    const now = formatDate(new Date())
    return this.add('cashAccounts', { ...account, currentBalance: account.initialBalance, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateCashAccount(id: string, updates: Partial<CashAccount>): CashAccount {
    return this.updateEntity('cashAccounts', id, updates)
  }
  deleteCashAccount(id: string): boolean {
    return this.remove('cashAccounts', id)
  }

  // Transactions
  getTransactions(): Transaction[] {
    return this.getArray<Transaction>('transactions')
  }
  getTransactionsByAccount(accountId: string): Transaction[] {
    return this.filter<Transaction>('transactions', (t) => t.cashAccountId === accountId)
  }
  getTransactionsByBuilding(buildingId: string): Transaction[] {
    return this.filter<Transaction>('transactions', (t) => t.buildingId === buildingId)
  }
  createTransaction(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Transaction {
    const now = formatDate(new Date())
    return this.add('transactions', { ...transaction, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateTransaction(id: string, updates: Partial<Transaction>): Transaction {
    return this.updateEntity('transactions', id, updates)
  }
  deleteTransaction(id: string): boolean {
    return this.remove('transactions', id)
  }

  // Expenses
  getExpenses(): Expense[] {
    return this.getArray<Expense>('expenses')
  }
  getExpensesByBuilding(buildingId: string): Expense[] {
    return this.filter<Expense>('expenses', (e) => e.buildingId === buildingId)
  }
  getExpensesBySupplier(supplierId: string): Expense[] {
    return this.filter<Expense>('expenses', (e) => e.supplierId === supplierId)
  }
  getExpense(id: string): Expense | undefined {
    return this.find<Expense>('expenses', id)
  }
  createExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Expense {
    const now = formatDate(new Date())
    return this.add('expenses', { ...expense, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateExpense(id: string, updates: Partial<Expense>): Expense {
    return this.updateEntity('expenses', id, updates)
  }
  deleteExpense(id: string): boolean {
    return this.remove('expenses', id)
  }

  // Suppliers
  getSuppliers(): Supplier[] {
    return this.getArray<Supplier>('suppliers')
  }
  getSupplier(id: string): Supplier | undefined {
    return this.find<Supplier>('suppliers', id)
  }
  createSupplier(supplier: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>): Supplier {
    const now = formatDate(new Date())
    return this.add('suppliers', { ...supplier, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateSupplier(id: string, updates: Partial<Supplier>): Supplier {
    return this.updateEntity('suppliers', id, updates)
  }
  deleteSupplier(id: string): boolean {
    return this.remove('suppliers', id)
  }

  // Recurring Expenses
  getRecurringExpenses(): RecurringExpense[] {
    return this.getArray<RecurringExpense>('recurringExpenses')
  }
  getRecurringExpensesByBuilding(buildingId: string): RecurringExpense[] {
    return this.filter<RecurringExpense>('recurringExpenses', (re) => re.buildingId === buildingId)
  }
  createRecurringExpense(expense: Omit<RecurringExpense, 'id' | 'createdAt' | 'updatedAt'>): RecurringExpense {
    const now = formatDate(new Date())
    return this.add('recurringExpenses', { ...expense, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateRecurringExpense(id: string, updates: Partial<RecurringExpense>): RecurringExpense {
    return this.updateEntity('recurringExpenses', id, updates)
  }
  deleteRecurringExpense(id: string): boolean {
    return this.remove('recurringExpenses', id)
  }

  // Meetings
  getMeetings(): Meeting[] {
    return this.getArray<Meeting>('meetings')
  }
  getMeetingsByBuilding(buildingId: string): Meeting[] {
    return this.filter<Meeting>('meetings', (m) => m.buildingId === buildingId)
  }
  getMeeting(id: string): Meeting | undefined {
    return this.find<Meeting>('meetings', id)
  }
  createMeeting(meeting: Omit<Meeting, 'id' | 'createdAt' | 'updatedAt'>): Meeting {
    const now = formatDate(new Date())
    return this.add('meetings', { ...meeting, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateMeeting(id: string, updates: Partial<Meeting>): Meeting {
    return this.updateEntity('meetings', id, updates)
  }
  deleteMeeting(id: string): boolean {
    return this.remove('meetings', id)
  }

  // Agenda Items
  getAgendaItems(): AgendaItem[] {
    return this.getArray<AgendaItem>('agendaItems')
  }
  getAgendaItemsByMeeting(meetingId: string): AgendaItem[] {
    return this.filter<AgendaItem>('agendaItems', (ai) => ai.meetingId === meetingId)
  }
  createAgendaItem(item: Omit<AgendaItem, 'id' | 'createdAt' | 'updatedAt'>): AgendaItem {
    const now = formatDate(new Date())
    return this.add('agendaItems', { ...item, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateAgendaItem(id: string, updates: Partial<AgendaItem>): AgendaItem {
    return this.updateEntity('agendaItems', id, updates)
  }
  deleteAgendaItem(id: string): boolean {
    return this.remove('agendaItems', id)
  }

  // Attendance
  getAttendances(): Attendance[] {
    return this.getArray<Attendance>('attendances')
  }
  getAttendancesByMeeting(meetingId: string): Attendance[] {
    return this.filter<Attendance>('attendances', (a) => a.meetingId === meetingId)
  }
  createAttendance(attendance: Omit<Attendance, 'id' | 'createdAt' | 'updatedAt'>): Attendance {
    const now = formatDate(new Date())
    return this.add('attendances', { ...attendance, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateAttendance(id: string, updates: Partial<Attendance>): Attendance {
    return this.updateEntity('attendances', id, updates)
  }
  deleteAttendance(id: string): boolean {
    return this.remove('attendances', id)
  }

  // Proxies
  getProxies(): Proxy[] {
    return this.getArray<Proxy>('proxies')
  }
  getProxiesByMeeting(meetingId: string): Proxy[] {
    return this.filter<Proxy>('proxies', (p) => p.meetingId === meetingId)
  }
  createProxy(proxy: Omit<Proxy, 'id' | 'createdAt' | 'updatedAt'>): Proxy {
    const now = formatDate(new Date())
    return this.add('proxies', { ...proxy, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateProxy(id: string, updates: Partial<Proxy>): Proxy {
    return this.updateEntity('proxies', id, updates)
  }
  deleteProxy(id: string): boolean {
    return this.remove('proxies', id)
  }

  // Decisions
  getDecisions(): Decision[] {
    return this.getArray<Decision>('decisions')
  }
  getDecisionsByMeeting(meetingId: string): Decision[] {
    return this.filter<Decision>('decisions', (d) => d.meetingId === meetingId)
  }
  createDecision(decision: Omit<Decision, 'id' | 'createdAt' | 'updatedAt'>): Decision {
    const now = formatDate(new Date())
    return this.add('decisions', { ...decision, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateDecision(id: string, updates: Partial<Decision>): Decision {
    return this.updateEntity('decisions', id, updates)
  }
  deleteDecision(id: string): boolean {
    return this.remove('decisions', id)
  }

  // Announcements
  getAnnouncements(): Announcement[] {
    return this.getArray<Announcement>('announcements')
  }
  getAnnouncementsByBuilding(buildingId: string): Announcement[] {
    return this.filter<Announcement>('announcements', (a) => a.buildingId === buildingId || !a.buildingId)
  }
  getAnnouncementsForUser(userId: string, userRole: string, buildingIds?: string[]): Announcement[] {
    return this.filter<Announcement>('announcements', (a) => {
      if (a.targetRoles.length > 0 && !a.targetRoles.includes(userRole as any)) return false
      if (a.targetBuildingIds?.length && buildingIds && !a.targetBuildingIds.some((id) => buildingIds.includes(id))) return false
      if (a.targetApartmentIds?.length) return false // TODO: filter by user's apartments
      if (a.expiresAt && new Date(a.expiresAt) < new Date()) return false
      if (a.publishAt && new Date(a.publishAt) > new Date()) return false
      return true
    })
  }
  createAnnouncement(announcement: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>): Announcement {
    const now = formatDate(new Date())
    return this.add('announcements', { ...announcement, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateAnnouncement(id: string, updates: Partial<Announcement>): Announcement {
    return this.updateEntity('announcements', id, updates)
  }
  deleteAnnouncement(id: string): boolean {
    return this.remove('announcements', id)
  }
  markAnnouncementRead(id: string, userId: string): Announcement | null {
    const announcement = this.getAnnouncements().find((a) => a.id === id)
    if (!announcement) return null
    if (!announcement.readBy.includes(userId)) {
      return this.updateAnnouncement(id, { readBy: [...announcement.readBy, userId] })
    }
    return announcement
  }

  // Complaints
  getComplaints(): Complaint[] {
    return this.getArray<Complaint>('complaints')
  }
  getComplaintsByBuilding(buildingId: string): Complaint[] {
    return this.filter<Complaint>('complaints', (c) => c.buildingId === buildingId)
  }
  getComplaintsByReporter(reporterId: string): Complaint[] {
    return this.filter<Complaint>('complaints', (c) => c.reporterId === reporterId)
  }
  createComplaint(complaint: Omit<Complaint, 'id' | 'createdAt' | 'updatedAt'>): Complaint {
    const now = formatDate(new Date())
    return this.add('complaints', { ...complaint, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateComplaint(id: string, updates: Partial<Complaint>): Complaint {
    return this.updateEntity('complaints', id, updates)
  }
  deleteComplaint(id: string): boolean {
    return this.remove('complaints', id)
  }

  // Documents
  getDocuments(): Document[] {
    return this.getArray<Document>('documents')
  }
  getDocumentsByBuilding(buildingId: string): Document[] {
    return this.filter<Document>('documents', (d) => d.buildingId === buildingId)
  }
  getDocumentsByApartment(apartmentId: string): Document[] {
    return this.filter<Document>('documents', (d) => d.apartmentId === apartmentId)
  }
  createDocument(document: Omit<Document, 'id' | 'createdAt' | 'updatedAt'>): Document {
    const now = formatDate(new Date())
    return this.add('documents', { ...document, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateDocument(id: string, updates: Partial<Document>): Document {
    return this.updateEntity('documents', id, updates)
  }
  deleteDocument(id: string): boolean {
    return this.remove('documents', id)
  }

  // Audit Logs
  getAuditLogs(): AuditLog[] {
    return this.getArray<AuditLog>('auditLogs')
  }
  getAuditLogsByBuilding(buildingId: string): AuditLog[] {
    return this.filter<AuditLog>('auditLogs', (a) => a.buildingId === buildingId)
  }
  getAuditLogsByUser(userId: string): AuditLog[] {
    return this.filter<AuditLog>('auditLogs', (a) => a.userId === userId)
  }
  createAuditLog(log: Omit<AuditLog, 'id' | 'createdAt'>): AuditLog {
    const now = formatDate(new Date())
    return this.add('auditLogs', { ...log, id: generateId(), createdAt: now })
  }

  // Target Funds
  getTargetFunds(): TargetFund[] {
    return this.getArray<TargetFund>('targetFunds')
  }
  getTargetFundsByBuilding(buildingId: string): TargetFund[] {
    return this.filter<TargetFund>('targetFunds', (tf) => tf.buildingId === buildingId)
  }
  getTargetFund(id: string): TargetFund | undefined {
    return this.find<TargetFund>('targetFunds', id)
  }
  createTargetFund(fund: Omit<TargetFund, 'id' | 'createdAt' | 'updatedAt'>): TargetFund {
    const now = formatDate(new Date())
    return this.add('targetFunds', { ...fund, currentAmount: 0, id: generateId(), createdAt: now, updatedAt: now })
  }
  updateTargetFund(id: string, updates: Partial<TargetFund>): TargetFund {
    return this.updateEntity('targetFunds', id, updates)
  }
  deleteTargetFund(id: string): boolean {
    return this.remove('targetFunds', id)
  }

  // Financial Reports
  getFinancialReports(): FinancialReport[] {
    return this.getArray<FinancialReport>('financialReports')
  }
  getFinancialReportsByBuilding(buildingId: string): FinancialReport[] {
    return this.filter<FinancialReport>('financialReports', (r) => r.buildingId === buildingId)
  }
  createFinancialReport(report: Omit<FinancialReport, 'id' | 'createdAt' | 'updatedAt'>): FinancialReport {
    const now = formatDate(new Date())
    return this.add('financialReports', { ...report, id: generateId(), createdAt: now, updatedAt: now })
  }
  deleteFinancialReport(id: string): boolean {
    return this.remove('financialReports', id)
  }

  // Seed Initial Data
  private seedInitialData(): void {
    const now = formatDate(new Date())

    // Create demo users matching DEMO_ACCOUNTS
    const demoUsers: User[] = [
      {
        id: 'usr-admin',
        email: 'admin@smartvhod.bg',
        name: 'Системен администратор',
        role: 'system_admin',
        buildingIds: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr-manager',
        email: 'manager@smartvhod.bg',
        name: 'Управляващ на имоти',
        role: 'property_manager',
        buildingIds: ['bld-1', 'bld-2'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr-cashier',
        email: 'cashier@smartvhod.bg',
        name: 'Касиер',
        role: 'cashier',
        buildingIds: ['bld-1'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr-board',
        email: 'board@smartvhod.bg',
        name: 'Член на управата',
        role: 'board_member',
        buildingIds: ['bld-1'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr-owner',
        email: 'owner@smartvhod.bg',
        name: 'Собственик',
        role: 'owner',
        buildingIds: ['bld-1'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr-resident',
        email: 'resident@smartvhod.bg',
        name: 'Наемник/Ползвател',
        role: 'resident',
        buildingIds: ['bld-1'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'usr-auditor',
        email: 'auditor@smartvhod.bg',
        name: 'Ревизор',
        role: 'auditor',
        buildingIds: ['bld-1', 'bld-2'],
        createdAt: now,
        updatedAt: now,
      },
    ]
    this.data!.users = demoUsers

    // Buildings
    const buildings: Building[] = [
      {
        id: 'bld-1',
        name: 'ЖК „Слънчев бряг“',
        address: 'ул. Морска 15',
        city: 'Варна',
        postalCode: '9000',
        totalFloors: 8,
        totalEntrances: 2,
        totalApartments: 32,
        commonAreas: [],
        managerId: 'usr-manager',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bld-2',
        name: 'Резиденция „Парк Вию“',
        address: 'бул. Витоша 42',
        city: 'София',
        postalCode: '1463',
        totalFloors: 6,
        totalEntrances: 1,
        totalApartments: 18,
        commonAreas: [],
        managerId: 'usr-manager',
        createdAt: now,
        updatedAt: now,
      },
    ]
    this.data!.buildings = buildings

    // Common Areas
    const commonAreas: CommonArea[] = [
      { id: 'ca-1', buildingId: 'bld-1', name: 'Фойе и холи', description: 'Общи части на етажите', area: 120, idealParts: 1200000, createdAt: now, updatedAt: now },
      { id: 'ca-2', buildingId: 'bld-1', name: 'Подземен гараж', description: 'Паркинг места', area: 800, idealParts: 8000000, createdAt: now, updatedAt: now },
      { id: 'ca-3', buildingId: 'bld-1', name: 'Крив дах', description: 'Технически помещения', area: 50, idealParts: 500000, createdAt: now, updatedAt: now },
      { id: 'ca-4', buildingId: 'bld-2', name: 'Фойе', description: 'Входна група', area: 60, idealParts: 600000, createdAt: now, updatedAt: now },
      { id: 'ca-5', buildingId: 'bld-2', name: 'Двор и озеленение', description: 'Дворово пространство', area: 300, idealParts: 3000000, createdAt: now, updatedAt: now },
    ]
    this.data!.commonAreas = commonAreas

    // Entrances
    const entrances: Entrance[] = [
      { id: 'ent-1', buildingId: 'bld-1', name: 'Подхождене А', floorCount: 8, apartmentsPerFloor: 2, createdAt: now, updatedAt: now },
      { id: 'ent-2', buildingId: 'bld-1', name: 'Подхождене Б', floorCount: 8, apartmentsPerFloor: 2, createdAt: now, updatedAt: now },
      { id: 'ent-3', buildingId: 'bld-2', name: 'Подхождене А', floorCount: 6, apartmentsPerFloor: 3, createdAt: now, updatedAt: now },
    ]
    this.data!.entrances = entrances

    // Apartments for bld-1
    const apartments: Apartment[] = []
    let aptNum = 1
    for (const entrance of ['ent-1', 'ent-2']) {
      for (let floor = 1; floor <= 8; floor++) {
        for (let unit = 1; unit <= 2; unit++) {
          const number = `${entrance === 'ent-1' ? 'А' : 'Б'}-${floor}${unit}`
          apartments.push({
            id: `apt-${aptNum}`,
            buildingId: 'bld-1',
            entranceId: entrance,
            number,
            floor,
            area: unit === 1 ? 85 : 72,
            idealParts: unit === 1 ? 850000 : 720000,
            roomCount: unit === 1 ? 3 : 2,
            type: 'residential',
            status: 'occupied',
            ownerIds: [],
            residentIds: [],
            createdAt: now,
            updatedAt: now,
          })
          aptNum++
        }
      }
    }
    // Apartments for bld-2
    for (let floor = 1; floor <= 6; floor++) {
      for (let unit = 1; unit <= 3; unit++) {
        const number = `А-${floor}${unit}`
        apartments.push({
          id: `apt-${aptNum}`,
          buildingId: 'bld-2',
          entranceId: 'ent-3',
          number,
          floor,
          area: unit === 1 ? 90 : unit === 2 ? 75 : 65,
          idealParts: unit === 1 ? 900000 : unit === 2 ? 750000 : 650000,
          roomCount: unit === 1 ? 3 : unit === 2 ? 2 : 1,
          type: 'residential',
          status: 'occupied',
          ownerIds: [],
          residentIds: [],
          createdAt: now,
          updatedAt: now,
        })
        aptNum++
      }
    }
    this.data!.apartments = apartments

    // Owners
    const owners: Owner[] = [
      { id: 'own-1', firstName: 'Иван', lastName: 'Петров', email: 'ivan.petrov@email.bg', phone: '+359 88 123 4567', address: 'ул. Царево 10, София', idNumber: '8001011234', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-2', firstName: 'Мария', lastName: 'Георгиева', email: 'maria.georgieva@email.bg', phone: '+359 89 234 5678', address: 'бул. България 25, Пловдив', idNumber: '8502155678', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-3', firstName: 'Петър', lastName: 'Иванов', email: 'petar.ivanov@email.bg', phone: '+359 87 345 6789', address: 'ул. Независимост 5, Варна', idNumber: '7803209012', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-4', firstName: 'Елена', lastName: 'Димитрова', email: 'elena.dimitrova@email.bg', phone: '+359 88 456 7890', address: 'ул. Сливница 12, Бургас', idNumber: '9004123456', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-5', firstName: 'Георги', lastName: 'Стоянов', email: 'georgi.stoyanov@email.bg', phone: '+359 89 567 8901', address: 'ул. Хан Аспарух 8, Русе', idNumber: '8205257890', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-6', firstName: 'Стефания', lastName: 'Николова', email: 'stefania.nikolova@email.bg', phone: '+359 87 678 9012', address: 'бул. Цар Освободител 30, София', idNumber: '8806301234', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-7', firstName: 'Александър', lastName: 'Христов', email: 'alex.hristov@email.bg', phone: '+359 88 789 0123', address: 'ул. Граф Игнатiev 15, Пловдив', idNumber: '7507285678', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-8', firstName: 'Надежда', lastName: 'Михайлова', email: 'nadezhda.mihaylova@email.bg', phone: '+359 89 890 1234', address: 'ул. Княз Борис I 20, Варна', idNumber: '9208159012', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-9', firstName: 'Димитър', lastName: 'Колев', email: 'dimitar.kolev@email.bg', phone: '+359 87 901 2345', address: 'ул. Княжна Мария Луиза 5, София', idNumber: '8309223456', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-10', firstName: 'Румяна', lastName: 'Василева', email: 'rumyana.vasileva@email.bg', phone: '+359 88 012 3456', address: 'бул. Александровска 40, Пловдив', idNumber: '8710107890', isCompany: false, ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-11', firstName: 'ИВАНОВ ООД', lastName: '', email: 'office@ivanovltd.bg', phone: '+359 2 123 4567', address: 'ул. Търговска 5, София', vatNumber: 'BG123456789', isCompany: true, companyName: 'ИВАНОВ ООД', ownerships: [], createdAt: now, updatedAt: now },
      { id: 'own-12', firstName: 'ПЕТРОВ ЕООД', lastName: '', email: 'contact@petrovltd.bg', phone: '+359 2 234 5678', address: 'бул. Христо Ботев 10, Варна', vatNumber: 'BG987654321', isCompany: true, companyName: 'ПЕТРОВ ЕООД', ownerships: [], createdAt: now, updatedAt: now },
    ]
    this.data!.owners = owners

    // Ownerships - assign apartments to owners
    const ownerships: Ownership[] = []
    let ownIdx = 0
    for (let i = 0; i < apartments.length; i++) {
      const apt = apartments[i]!
      const owner = owners[ownIdx % owners.length]!
      ownerships.push({
        id: `ownsh-${ownerships.length + 1}`,
        ownerId: owner.id,
        apartmentId: apt.id,
        buildingId: apt.buildingId,
        idealParts: apt.idealParts,
        startDate: '2023-01-01',
        acquisitionType: 'purchase',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      apt.ownerIds.push(owner.id)
      ownIdx++
    }
    this.data!.ownerships = ownerships

    // Residents
    const residents: Resident[] = [
      { id: 'res-1', firstName: 'Иван', lastName: 'Петров', email: 'ivan.petrov@email.bg', phone: '+359 88 123 4567', idNumber: '8001011234', residencyStatus: 'owner', apartmentId: 'apt-1', buildingId: 'bld-1', moveInDate: '2023-01-15', emergencyContact: 'Мария Петрова', emergencyPhone: '+359 88 111 2222', createdAt: now, updatedAt: now },
      { id: 'res-2', firstName: 'Мария', lastName: 'Георгиева', email: 'maria.georgieva@email.bg', phone: '+359 89 234 5678', idNumber: '8502155678', residencyStatus: 'owner', apartmentId: 'apt-2', buildingId: 'bld-1', moveInDate: '2023-02-01', emergencyContact: 'Петър Георгиев', emergencyPhone: '+359 89 333 4444', createdAt: now, updatedAt: now },
      { id: 'res-3', firstName: 'Петър', lastName: 'Иванов', email: 'petar.ivanov@email.bg', phone: '+359 87 345 6789', idNumber: '7803209012', residencyStatus: 'owner', apartmentId: 'apt-3', buildingId: 'bld-1', moveInDate: '2022-12-01', emergencyContact: 'Елена Иванова', emergencyPhone: '+359 87 555 6666', createdAt: now, updatedAt: now },
      { id: 'res-4', firstName: 'Елена', lastName: 'Димитрова', email: 'elena.dimitrova@email.bg', phone: '+359 88 456 7890', idNumber: '9004123456', residencyStatus: 'owner', apartmentId: 'apt-4', buildingId: 'bld-1', moveInDate: '2023-03-15', emergencyContact: 'Георги Димитров', emergencyPhone: '+359 88 777 8888', createdAt: now, updatedAt: now },
      { id: 'res-5', firstName: 'Георги', lastName: 'Стоянов', email: 'georgi.stoyanov@email.bg', phone: '+359 89 567 8901', idNumber: '8205257890', residencyStatus: 'owner', apartmentId: 'apt-5', buildingId: 'bld-1', moveInDate: '2023-01-20', emergencyContact: 'Стефания Стоянова', emergencyPhone: '+359 89 999 0000', createdAt: now, updatedAt: now },
      { id: 'res-6', firstName: 'Стефания', lastName: 'Николова', email: 'stefania.nikolova@email.bg', phone: '+359 87 678 9012', idNumber: '8806301234', residencyStatus: 'owner', apartmentId: 'apt-6', buildingId: 'bld-1', moveInDate: '2023-02-10', emergencyContact: 'Александър Николов', emergencyPhone: '+359 87 111 2222', createdAt: now, updatedAt: now },
      { id: 'res-7', firstName: 'Александър', lastName: 'Христов', email: 'alex.hristov@email.bg', phone: '+359 88 789 0123', idNumber: '7507285678', residencyStatus: 'owner', apartmentId: 'apt-7', buildingId: 'bld-1', moveInDate: '2022-11-01', emergencyContact: 'Надежда Христова', emergencyPhone: '+359 88 333 4444', createdAt: now, updatedAt: now },
      { id: 'res-8', firstName: 'Надежда', lastName: 'Михайлова', email: 'nadezhda.mihaylova@email.bg', phone: '+359 89 890 1234', idNumber: '9208159012', residencyStatus: 'owner', apartmentId: 'apt-8', buildingId: 'bld-1', moveInDate: '2023-04-01', emergencyContact: 'Димитър Михайлов', emergencyPhone: '+359 89 555 6666', createdAt: now, updatedAt: now },
      { id: 'res-9', firstName: 'Димитър', lastName: 'Колев', email: 'dimitar.kolev@email.bg', phone: '+359 87 901 2345', idNumber: '8309223456', residencyStatus: 'owner', apartmentId: 'apt-9', buildingId: 'bld-1', moveInDate: '2023-01-10', emergencyContact: 'Румяна Колева', emergencyPhone: '+359 87 777 8888', createdAt: now, updatedAt: now },
      { id: 'res-10', firstName: 'Румяна', lastName: 'Василева', email: 'rumyana.vasileva@email.bg', phone: '+359 88 012 3456', idNumber: '8710107890', residencyStatus: 'owner', apartmentId: 'apt-10', buildingId: 'bld-1', moveInDate: '2023-02-20', emergencyContact: 'Иван Василев', emergencyPhone: '+359 88 999 0000', createdAt: now, updatedAt: now },
      // Tenants
      { id: 'res-11', firstName: 'Стефан', lastName: 'Диментов', email: 'stefan.dimentov@email.bg', phone: '+359 88 222 3333', idNumber: '9501154321', residencyStatus: 'tenant', apartmentId: 'apt-11', buildingId: 'bld-1', moveInDate: '2023-05-01', emergencyContact: 'Петя Диментова', emergencyPhone: '+359 88 444 5555', createdAt: now, updatedAt: now },
      { id: 'res-12', firstName: 'Петя', lastName: 'Димитрова', email: 'petya.dimitrova@email.bg', phone: '+359 89 333 4444', idNumber: '9302285432', residencyStatus: 'tenant', apartmentId: 'apt-12', buildingId: 'bld-1', moveInDate: '2023-06-01', emergencyContact: 'Стефан Димитров', emergencyPhone: '+359 89 666 7777', createdAt: now, updatedAt: now },
      { id: 'res-13', firstName: 'Михаил', lastName: 'Тодоров', email: 'mihail.todorov@email.bg', phone: '+359 87 444 5555', idNumber: '9803126543', residencyStatus: 'tenant', apartmentId: 'apt-13', buildingId: 'bld-1', moveInDate: '2023-07-01', emergencyContact: 'Анна Тодорова', emergencyPhone: '+359 87 888 9999', createdAt: now, updatedAt: now },
      { id: 'res-14', firstName: 'Анна', lastName: 'Стефанова', email: 'anna.stefanova@email.bg', phone: '+359 88 555 6666', idNumber: '9604257654', residencyStatus: 'tenant', apartmentId: 'apt-14', buildingId: 'bld-1', moveInDate: '2023-08-01', emergencyContact: 'Михаил Стефанов', emergencyPhone: '+359 88 000 1111', createdAt: now, updatedAt: now },
      { id: 'res-15', firstName: 'Борис', lastName: 'Краев', email: 'boris.kraev@email.bg', phone: '+359 89 666 7777', idNumber: '9405188765', residencyStatus: 'tenant', apartmentId: 'apt-15', buildingId: 'bld-1', moveInDate: '2023-09-01', emergencyContact: 'Елена Краева', emergencyPhone: '+359 89 222 3333', createdAt: now, updatedAt: now },
      // bld-2 residents
      { id: 'res-16', firstName: 'Васил', lastName: 'Пенев', email: 'vasil.penev@email.bg', phone: '+359 88 777 8888', idNumber: '8106109876', residencyStatus: 'owner', apartmentId: 'apt-33', buildingId: 'bld-2', moveInDate: '2023-01-01', emergencyContact: 'Елена Пeneva', emergencyPhone: '+359 88 444 5555', createdAt: now, updatedAt: now },
      { id: 'res-17', firstName: 'Елена', lastName: 'Пeneva', email: 'elena.peneva@email.bg', phone: '+359 89 888 9999', idNumber: '8407220987', residencyStatus: 'owner', apartmentId: 'apt-34', buildingId: 'bld-2', moveInDate: '2023-01-15', emergencyContact: 'Васил Пенев', emergencyPhone: '+359 89 666 7777', createdAt: now, updatedAt: now },
      { id: 'res-18', firstName: 'Иван', lastName: 'Марков', email: 'ivan.markov@email.bg', phone: '+359 87 999 0000', idNumber: '8908152098', residencyStatus: 'owner', apartmentId: 'apt-35', buildingId: 'bld-2', moveInDate: '2023-02-01', emergencyContact: 'Мария Маркова', emergencyPhone: '+359 87 888 9999', createdAt: now, updatedAt: now },
    ]
    this.data!.residents = residents

    // Link residents to apartments
    for (const resident of residents) {
      if (resident.apartmentId) {
        const apt = apartments.find((a) => a.id === resident.apartmentId)
        if (apt) {
          apt.residentIds.push(resident.id)
        }
      }
    }

    // Fee Types
    const feeTypes: FeeType[] = [
      { id: 'ft-1', code: 'MONTHLY', name: 'Месечен внос за поддръжка', description: 'Редовен месечен внос за поддръжка на общите части', category: 'monthly', defaultCalculationMethod: 'ideal_parts', isActive: true, isSystem: true, createdAt: now, updatedAt: now },
      { id: 'ft-2', code: 'REPAIR_FUND', name: 'Ремонтен фонд', description: 'Внос за ремонтен фонд на сградата', category: 'repair_fund', defaultCalculationMethod: 'ideal_parts', isActive: true, isSystem: true, createdAt: now, updatedAt: now },
      { id: 'ft-3', code: 'MAINTENANCE', name: 'Текущ ремонт', description: 'Внос за текущ ремонт и дребни ремонти', category: 'monthly', defaultCalculationMethod: 'fixed', isActive: true, isSystem: false, createdAt: now, updatedAt: now },
      { id: 'ft-4', code: 'EXTRAORDINARY', name: 'Вънреден внос', description: 'Еднократен вънреден внос за големи ремонти', category: 'extraordinary', defaultCalculationMethod: 'ideal_parts', isActive: true, isSystem: false, createdAt: now, updatedAt: now },
      { id: 'ft-5', code: 'PARKING', name: 'Паркинг такса', description: 'Месечна такса за паркинг място', category: 'monthly', defaultCalculationMethod: 'fixed', isActive: true, isSystem: false, createdAt: now, updatedAt: now },
      { id: 'ft-6', code: 'PENALTY', name: 'Лихви за закъснение', description: 'Лихви за неплащане в срок', category: 'penalty', defaultCalculationMethod: 'fixed', isActive: true, isSystem: true, createdAt: now, updatedAt: now },
    ]
    this.data!.feeTypes = feeTypes

    // Fee Rules
    const feeRules: FeeRule[] = [
      { id: 'fr-1', buildingId: 'bld-1', feeTypeId: 'ft-1', calculationMethod: 'ideal_parts', amountPerIdealPart: 2, isActive: true, validFrom: '2024-01-01', createdAt: now, updatedAt: now },
      { id: 'fr-2', buildingId: 'bld-1', feeTypeId: 'ft-2', calculationMethod: 'ideal_parts', amountPerIdealPart: 1, isActive: true, validFrom: '2024-01-01', createdAt: now, updatedAt: now },
      { id: 'fr-3', buildingId: 'bld-1', feeTypeId: 'ft-3', calculationMethod: 'fixed', fixedAmount: 200, isActive: true, validFrom: '2024-01-01', createdAt: now, updatedAt: now },
      { id: 'fr-4', buildingId: 'bld-1', feeTypeId: 'ft-5', calculationMethod: 'fixed', fixedAmount: 5000, isActive: true, validFrom: '2024-01-01', createdAt: now, updatedAt: now },
      { id: 'fr-5', buildingId: 'bld-2', feeTypeId: 'ft-1', calculationMethod: 'ideal_parts', amountPerIdealPart: 3, isActive: true, validFrom: '2024-01-01', createdAt: now, updatedAt: now },
      { id: 'fr-6', buildingId: 'bld-2', feeTypeId: 'ft-2', calculationMethod: 'ideal_parts', amountPerIdealPart: 1, isActive: true, validFrom: '2024-01-01', createdAt: now, updatedAt: now },
    ]
    this.data!.feeRules = feeRules

    // Cash Accounts
    const cashAccounts: CashAccount[] = [
      { id: 'acc-1', buildingId: 'bld-1', name: 'Каса', type: 'cash', currency: 'EUR', initialBalance: 50000, currentBalance: 50000, isActive: true, createdAt: now, updatedAt: now },
      { id: 'acc-2', buildingId: 'bld-1', name: 'Банкова сметка УНИКРЕДИТ', type: 'bank', currency: 'EUR', iban: 'BG80UNCR70001523456789', bic: 'UNCRBGSF', bankName: 'УниКредит Булбанк АД', initialBalance: 1500000, currentBalance: 1500000, isActive: true, createdAt: now, updatedAt: now },
      { id: 'acc-3', buildingId: 'bld-1', name: 'Ремонтен фонд', type: 'repair_fund', currency: 'EUR', initialBalance: 800000, currentBalance: 800000, isActive: true, createdAt: now, updatedAt: now },
      { id: 'acc-4', buildingId: 'bld-1', name: 'Фонд за текущ ремонт', type: 'maintenance_fund', currency: 'EUR', initialBalance: 200000, currentBalance: 200000, isActive: true, createdAt: now, updatedAt: now },
      { id: 'acc-5', buildingId: 'bld-2', name: 'Каса', type: 'cash', currency: 'EUR', initialBalance: 20000, currentBalance: 20000, isActive: true, createdAt: now, updatedAt: now },
      { id: 'acc-6', buildingId: 'bld-2', name: 'Банкова сметка ДСК', type: 'bank', currency: 'EUR', iban: 'BG12STSA93000012345678', bic: 'STSABGSF', bankName: 'ДСК Банк АД', initialBalance: 500000, currentBalance: 500000, isActive: true, createdAt: now, updatedAt: now },
      { id: 'acc-7', buildingId: 'bld-2', name: 'Ремонтен фонд', type: 'repair_fund', currency: 'EUR', initialBalance: 300000, currentBalance: 300000, isActive: true, createdAt: now, updatedAt: now },
    ]
    this.data!.cashAccounts = cashAccounts

    // Target Funds
    const targetFunds: TargetFund[] = [
      { id: 'tf-1', buildingId: 'bld-1', name: 'Замяна на покрив', description: 'Събиране средства за замяна на покрива на сградата', targetAmount: 15000000, currentAmount: 4500000, startDate: '2023-01-01', targetDate: '2025-12-31', isActive: true, cashAccountId: 'acc-3', createdAt: now, updatedAt: now },
      { id: 'tf-2', buildingId: 'bld-1', name: 'Модернизация на асансьори', description: 'Пълна замяна на двата асансьора', targetAmount: 12000000, currentAmount: 2000000, startDate: '2024-01-01', targetDate: '2026-06-30', isActive: true, cashAccountId: 'acc-3', createdAt: now, updatedAt: now },
      { id: 'tf-3', buildingId: 'bld-2', name: 'Ремонт на фасада', description: 'Термоизолация и боядисване на фасада', targetAmount: 8000000, currentAmount: 1500000, startDate: '2023-06-01', targetDate: '2025-06-30', isActive: true, cashAccountId: 'acc-7', createdAt: now, updatedAt: now },
    ]
    this.data!.targetFunds = targetFunds

    // Generate sample assessments and payments for last 12 months
    this.generateSampleFinancialData(now)

    // Sample suppliers
    const suppliers: Supplier[] = [
      { id: 'sup-1', name: 'Електродистрибуция Юг ЕАД', vatNumber: 'BG123456789', address: 'бул. България 100, Пловдив', phone: '+359 32 123 456', email: 'billing@edis.bg', contactPerson: 'Иван Петров', paymentTerms: 14, category: 'utility', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-2', name: 'Водоканал Варна АД', vatNumber: 'BG987654321', address: 'ул. Приморски 10, Варна', phone: '+359 52 234 567', email: 'billing@vodokanal.bg', contactPerson: 'Мария Георгиева', paymentTerms: 14, category: 'utility', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-3', name: 'Овергаз Инк АД', vatNumber: 'BG456789123', address: 'бул. Христо Ботев 50, София', phone: '+359 2 345 678', email: 'billing@overgas.bg', contactPerson: 'Петър Иванов', paymentTerms: 14, category: 'utility', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-4', name: 'Градска чистота ООД', vatNumber: 'BG789123456', address: 'ул. Тракия 20, Варна', phone: '+359 52 456 789', email: 'office@gradskachistota.bg', contactPerson: 'Георги Стоянов', paymentTerms: 30, category: 'maintenance', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-5', name: 'Асансьори България ЕООД', vatNumber: 'BG321654987', address: 'ул. Лековска 15, София', phone: '+359 2 567 890', email: 'service@asansori.bg', contactPerson: 'Димитър Колев', paymentTerms: 30, category: 'maintenance', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-6', name: 'Застрахователна компания „Лев Иншърнс“ АД', vatNumber: 'BG654987321', address: 'бул. Витоша 30, София', phone: '+359 2 678 901', email: 'claims@levins.bg', contactPerson: 'Румяна Василева', paymentTerms: 30, category: 'insurance', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-7', name: 'Управляваща компания „Смарт Мениджмънт“ ЕООД', vatNumber: 'BG111222333', address: 'ул. Граф Игнатiev 10, София', phone: '+359 2 789 012', email: 'office@smartmgmt.bg', contactPerson: 'Стефания Николова', paymentTerms: 15, category: 'management', isActive: true, createdAt: now, updatedAt: now },
      { id: 'sup-8', name: 'Строителна компания „Би Билд“ АД', vatNumber: 'BG444555666', address: 'ул. Шипченски проход 25, София', phone: '+359 2 890 123', email: 'projects@bbuild.bg', contactPerson: 'Александър Христов', paymentTerms: 30, category: 'repair', isActive: true, createdAt: now, updatedAt: now },
    ]
    this.data!.suppliers = suppliers

    // Sample expenses
    const expenses: Expense[] = [
      { id: 'exp-1', buildingId: 'bld-1', supplierId: 'sup-1', cashAccountId: 'acc-2', amount: 450000, vatAmount: 90000, totalAmount: 540000, date: '2024-01-15', dueDate: '2024-01-29', category: 'utility', description: 'Електричество за обща част - януари 2024', invoiceNumber: 'EL-2024-001234', invoiceDate: '2024-01-10', status: 'paid', paymentId: 'pay-exp-1', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-2', buildingId: 'bld-1', supplierId: 'sup-2', cashAccountId: 'acc-2', amount: 180000, vatAmount: 36000, totalAmount: 216000, date: '2024-01-15', dueDate: '2024-01-29', category: 'utility', description: 'Вода и канализация - януари 2024', invoiceNumber: 'WK-2024-000567', invoiceDate: '2024-01-10', status: 'paid', paymentId: 'pay-exp-2', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-3', buildingId: 'bld-1', supplierId: 'sup-4', cashAccountId: 'acc-2', amount: 120000, vatAmount: 24000, totalAmount: 144000, date: '2024-01-20', dueDate: '2024-02-19', category: 'maintenance', description: 'Извоз на домакински отпадъци - януари 2024', invoiceNumber: 'GC-2024-00123', invoiceDate: '2024-01-18', status: 'paid', paymentId: 'pay-exp-3', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-4', buildingId: 'bld-1', supplierId: 'sup-7', cashAccountId: 'acc-2', amount: 800000, vatAmount: 160000, totalAmount: 960000, date: '2024-01-01', dueDate: '2024-01-16', category: 'management', description: 'Управляващ такса - януари 2024', invoiceNumber: 'SM-2024-001', invoiceDate: '2024-01-01', status: 'paid', paymentId: 'pay-exp-4', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-5', buildingId: 'bld-1', supplierId: 'sup-6', cashAccountId: 'acc-2', amount: 300000, vatAmount: 60000, totalAmount: 360000, date: '2024-01-10', dueDate: '2024-02-09', category: 'insurance', description: 'Годишна застраховка на сградата 2024', invoiceNumber: 'LI-2024-005678', invoiceDate: '2024-01-05', status: 'paid', paymentId: 'pay-exp-5', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-6', buildingId: 'bld-1', supplierId: 'sup-3', cashAccountId: 'acc-2', amount: 280000, vatAmount: 56000, totalAmount: 336000, date: '2024-01-15', dueDate: '2024-01-29', category: 'utility', description: 'Природен газ за отопление - януари 2024', invoiceNumber: 'OG-2024-002345', invoiceDate: '2024-01-12', status: 'paid', paymentId: 'pay-exp-6', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-7', buildingId: 'bld-1', supplierId: 'sup-5', cashAccountId: 'acc-2', amount: 150000, vatAmount: 30000, totalAmount: 180000, date: '2024-01-20', dueDate: '2024-02-19', category: 'maintenance', description: 'Месечен сервиз на асансьори - януари 2024', invoiceNumber: 'AB-2024-00145', invoiceDate: '2024-01-18', status: 'paid', paymentId: 'pay-exp-7', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-8', buildingId: 'bld-2', supplierId: 'sup-1', cashAccountId: 'acc-6', amount: 250000, vatAmount: 50000, totalAmount: 300000, date: '2024-01-15', dueDate: '2024-01-29', category: 'utility', description: 'Електричество за обща част - януари 2024', invoiceNumber: 'EL-2024-001235', invoiceDate: '2024-01-10', status: 'paid', paymentId: 'pay-exp-8', attachments: [], createdAt: now, updatedAt: now },
      { id: 'exp-9', buildingId: 'bld-2', supplierId: 'sup-7', cashAccountId: 'acc-6', amount: 500000, vatAmount: 100000, totalAmount: 600000, date: '2024-01-01', dueDate: '2024-01-16', category: 'management', description: 'Управляващ такса - януари 2024', invoiceNumber: 'SM-2024-002', invoiceDate: '2024-01-01', status: 'paid', paymentId: 'pay-exp-9', attachments: [], createdAt: now, updatedAt: now },
    ]
    this.data!.expenses = expenses

    // Recurring expenses
    const recurringExpenses: RecurringExpense[] = [
      { id: 're-1', buildingId: 'bld-1', supplierId: 'sup-1', cashAccountId: 'acc-2', name: 'Електричество обща част', amount: 450000, vatAmount: 90000, frequency: 'monthly', startDate: '2024-01-01', category: 'utility', description: 'Месечна фактура за електричество', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
      { id: 're-2', buildingId: 'bld-1', supplierId: 'sup-2', cashAccountId: 'acc-2', name: 'Вода и канализация', amount: 180000, vatAmount: 36000, frequency: 'monthly', startDate: '2024-01-01', category: 'utility', description: 'Месечна фактура за вода', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
      { id: 're-3', buildingId: 'bld-1', supplierId: 'sup-4', cashAccountId: 'acc-2', name: 'Извоз на отпадъци', amount: 120000, vatAmount: 24000, frequency: 'monthly', startDate: '2024-01-01', category: 'maintenance', description: 'Месечен извоз на домакински отпадъци', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
      { id: 're-4', buildingId: 'bld-1', supplierId: 'sup-7', cashAccountId: 'acc-2', name: 'Управляващ такса', amount: 800000, vatAmount: 160000, frequency: 'monthly', startDate: '2024-01-01', category: 'management', description: 'Месечна управляваща такса', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
      { id: 're-5', buildingId: 'bld-1', supplierId: 'sup-5', cashAccountId: 'acc-2', name: 'Сервиз на асансьори', amount: 150000, vatAmount: 30000, frequency: 'monthly', startDate: '2024-01-01', category: 'maintenance', description: 'Месечен превентивен сервиз', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
      { id: 're-6', buildingId: 'bld-2', supplierId: 'sup-1', cashAccountId: 'acc-6', name: 'Електричество обща част', amount: 250000, vatAmount: 50000, frequency: 'monthly', startDate: '2024-01-01', category: 'utility', description: 'Месечна фактура за електричество', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
      { id: 're-7', buildingId: 'bld-2', supplierId: 'sup-7', cashAccountId: 'acc-6', name: 'Управляващ такса', amount: 500000, vatAmount: 100000, frequency: 'monthly', startDate: '2024-01-01', category: 'management', description: 'Месечна управляваща такса', autoGenerate: true, nextGenerationDate: '2024-02-01', createdAt: now, updatedAt: now },
    ]
    this.data!.recurringExpenses = recurringExpenses

    // Sample meetings
    const meetings: Meeting[] = [
      {
        id: 'mtg-1',
        buildingId: 'bld-1',
        title: 'Редовно годишно общо събрание 2024',
        description: 'Годишно общо събрание за утвърждаване на бюджет и отчет за 2023 г.',
        meetingType: 'ordinary',
        status: 'completed',
        scheduledAt: '2024-03-15T18:00:00',
        location: 'Конференция зала „Морски бряг“, ул. Морска 15, Варна',
        quorumRule: { type: 'simple_majority', requireOwnerPresence: true, countProxies: true },
        agendaItems: [],
        attendance: [],
        proxies: [],
        decisions: [],
        protocol: 'Протокол №1 от 15.03.2024 г. Отворено от председателя...',
        protocolGeneratedAt: '2024-03-16T10:00:00',
        createdBy: 'usr-manager',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'mtg-2',
        buildingId: 'bld-1',
        title: 'Вънредно общо събрание - Замяна на покрив',
        description: 'Обсуждане и гласуване за заплащане на замяна на покрива',
        meetingType: 'extraordinary',
        status: 'published',
        scheduledAt: '2024-02-20T18:30:00',
        location: 'Фойе на сградата, ул. Морска 15, Варна',
        quorumRule: { type: 'two_thirds', requireOwnerPresence: true, countProxies: true },
        agendaItems: [],
        attendance: [],
        proxies: [],
        decisions: [],
        createdBy: 'usr-manager',
        createdAt: now,
        updatedAt: now,
      },
    ]
    this.data!.meetings = meetings

    // Sample announcements
    const announcements: Announcement[] = [
      { id: 'ann-1', buildingId: 'bld-1', title: 'Планирано прекъсване на водоснабдяване', content: 'Уважаеми собственици и наемници, информираме ви, че на 25.01.2024 г. от 09:00 до 14:00 ч. ще има прекъсване на водоснабдяването заради ремонт на магистралата.', type: 'warning', authorId: 'usr-manager', authorRole: 'property_manager', targetRoles: ['owner', 'resident'], targetBuildingIds: ['bld-1'], isPinned: true, publishAt: '2024-01-20T10:00:00', expiresAt: '2024-01-25T14:00:00', attachments: [], readBy: [], createdAt: now, updatedAt: now },
      { id: 'ann-2', buildingId: 'bld-1', title: 'Редовно общо събрание - 15 март 2024', content: 'Позиваме ви на редовното годишно общо събрание за 15.03.2024 г. в 18:00 ч. Дневен ред: 1. Доклад за дейността за 2023 г. 2. Утвърждаване на бюджет за 2024 г. 3. Избор на управа.', type: 'meeting', authorId: 'usr-manager', authorRole: 'property_manager', targetRoles: ['owner'], targetBuildingIds: ['bld-1'], isPinned: true, publishAt: '2024-01-15T10:00:00', expiresAt: '2024-03-15T18:00:00', attachments: [], readBy: [], createdAt: now, updatedAt: now },
      { id: 'ann-3', buildingId: 'bld-1', title: 'Сменен график на извоз на отпадъци', content: 'По повод предстоящите празници, извозът на отпадъци през периода 24.12 - 07.01 ще се извършва по следния график: ...', type: 'info', authorId: 'usr-manager', authorRole: 'property_manager', targetRoles: ['owner', 'resident'], targetBuildingIds: ['bld-1'], isPinned: false, publishAt: '2023-12-20T10:00:00', expiresAt: '2024-01-10T10:00:00', attachments: [], readBy: [], createdAt: now, updatedAt: now },
      { id: 'ann-4', buildingId: 'bld-2', title: 'Планов превентивен ремонт на асансьор', content: 'На 30.01.2024 г. асансьорът ще бъде извън експлоатация за превентивен ремонт от 09:00 до 13:00 ч.', type: 'maintenance', authorId: 'usr-manager', authorRole: 'property_manager', targetRoles: ['owner', 'resident'], targetBuildingIds: ['bld-2'], isPinned: true, publishAt: '2024-01-25T10:00:00', expiresAt: '2024-01-30T13:00:00', attachments: [], readBy: [], createdAt: now, updatedAt: now },
    ]
    this.data!.announcements = announcements

    // Sample complaints
    const complaints: Complaint[] = [
      { id: 'cmp-1', buildingId: 'bld-1', apartmentId: 'apt-1', reporterId: 'res-1', reporterType: 'owner', title: 'Шум от ремонт в съседен апартамент', description: 'От няколко дни съседите правят ремонт и шумът е непоносим след 22:00 ч.', category: 'noise', priority: 'high', status: 'in_progress', assignedTo: 'usr-manager', resolution: '', resolvedAt: undefined, attachments: [], createdAt: now, updatedAt: now },
      { id: 'cmp-2', buildingId: 'bld-1', apartmentId: 'apt-5', reporterId: 'res-5', reporterType: 'owner', title: 'Проблем с отоплението', description: 'Радиаторите в спалнята не се загряват добре. Температурата е под 18 градуса.', category: 'maintenance', priority: 'urgent', status: 'open', assignedTo: 'usr-manager', resolution: '', resolvedAt: undefined, attachments: [], createdAt: now, updatedAt: now },
      { id: 'cmp-3', buildingId: 'bld-1', apartmentId: 'apt-11', reporterId: 'res-11', reporterType: 'tenant', title: 'Нечистота в общите части', description: 'Холът на 3-ти етаж не е почистен повече от седмица.', category: 'cleanliness', priority: 'medium', status: 'resolved', assignedTo: 'usr-manager', resolution: 'Почистено от екипа за чистота на 22.01.2024', resolvedAt: '2024-01-22T10:00:00', attachments: [], createdAt: now, updatedAt: now },
      { id: 'cmp-4', buildingId: 'bld-2', apartmentId: 'apt-33', reporterId: 'res-16', reporterType: 'owner', title: 'Паркинг място заето от чужд автомобил', description: 'Моето паркинг място (№12) е заето от непознат автомобил от вчера.', category: 'parking', priority: 'high', status: 'open', assignedTo: 'usr-manager', resolution: '', resolvedAt: undefined, attachments: [], createdAt: now, updatedAt: now },
    ]
    this.data!.complaints = complaints

    // Sample documents
    const documents: Document[] = [
      { id: 'doc-1', buildingId: 'bld-1', title: 'Протокол от редовно общо събрание 15.03.2024', description: 'Официален протокол от ГОС', category: 'protocol', fileName: 'protocol_2024_03_15.pdf', fileSize: 245000, mimeType: 'application/pdf', fileUrl: '/documents/protocol_2024_03_15.pdf', uploadedBy: 'usr-manager', accessLevel: 'owners', tags: ['2024', 'ГОС', 'протокол'], createdAt: now, updatedAt: now },
      { id: 'doc-2', buildingId: 'bld-1', title: 'Договор за управление с „Смарт Мениджмънт“ ЕООД', description: 'Договор за управление на сградата за 2024 г.', category: 'contract', fileName: 'contract_management_2024.pdf', fileSize: 180000, mimeType: 'application/pdf', fileUrl: '/documents/contract_management_2024.pdf', uploadedBy: 'usr-manager', accessLevel: 'board', tags: ['2024', 'договор', 'управление'], createdAt: now, updatedAt: now },
      { id: 'doc-3', buildingId: 'bld-1', title: 'Фактура за застраховка 2024', description: 'Годишна полица за застраховка на сградата', category: 'invoice', fileName: 'insurance_2024.pdf', fileSize: 320000, mimeType: 'application/pdf', fileUrl: '/documents/insurance_2024.pdf', uploadedBy: 'usr-manager', accessLevel: 'owners', tags: ['2024', 'застраховка', 'фактура'], createdAt: now, updatedAt: now },
      { id: 'doc-4', buildingId: 'bld-1', title: 'Акт за приемка на ремонт на покрив', description: 'Акт за приемка на извършени ремонтни работи', category: 'act', fileName: 'act_roof_repair.pdf', fileSize: 150000, mimeType: 'application/pdf', fileUrl: '/documents/act_roof_repair.pdf', uploadedBy: 'usr-manager', accessLevel: 'management', tags: ['2023', 'ремонт', 'покрив', 'акт'], createdAt: now, updatedAt: now },
      { id: 'doc-5', buildingId: 'bld-2', title: 'Протокол от редовно общо събрание 10.03.2024', description: 'Официален протокол от ГОС', category: 'protocol', fileName: 'protocol_2024_03_10_bld2.pdf', fileSize: 210000, mimeType: 'application/pdf', fileUrl: '/documents/protocol_2024_03_10_bld2.pdf', uploadedBy: 'usr-manager', accessLevel: 'owners', tags: ['2024', 'ГОС', 'протокол'], createdAt: now, updatedAt: now },
    ]
    this.data!.documents = documents

    // Initial audit logs
    const auditLogs: AuditLog[] = [
      { id: 'aud-1', userId: 'usr-manager', userName: 'Управляващ на имоти', userRole: 'property_manager', action: 'create', entityType: 'building', entityId: 'bld-1', entityName: 'ЖК „Слънчев бряг“', buildingId: 'bld-1', createdAt: now },
      { id: 'aud-2', userId: 'usr-manager', userName: 'Управляващ на имоти', userRole: 'property_manager', action: 'create', entityType: 'assessment', entityId: 'asm-1', entityName: 'Месечно начисление януари 2024', buildingId: 'bld-1', createdAt: now },
      { id: 'aud-3', userId: 'usr-cashier', userName: 'Касиер', userRole: 'cashier', action: 'payment', entityType: 'payment', entityId: 'pay-1', entityName: 'Плащане от Иван Петров', buildingId: 'bld-1', createdAt: now },
    ]
    this.data!.auditLogs = auditLogs

    this.saveToStorage()
  }

  private generateSampleFinancialData(now: string): void {
    const assessments: Assessment[] = []
    const assessmentItems: AssessmentItem[] = []
    const payments: Payment[] = []
    const paymentAllocations: PaymentAllocation[] = []
    const transactions: Transaction[] = []

    const feeTypeMonthly = this.data!.feeTypes.find((ft) => ft.code === 'MONTHLY')!
    const feeTypeRepair = this.data!.feeTypes.find((ft) => ft.code === 'REPAIR_FUND')!
    const feeTypeMaintenance = this.data!.feeTypes.find((ft) => ft.code === 'MAINTENANCE')!

    const feeRuleMonthlyBld1 = this.data!.feeRules.find((fr) => fr.buildingId === 'bld-1' && fr.feeTypeId === 'ft-1')!
    const feeRuleRepairBld1 = this.data!.feeRules.find((fr) => fr.buildingId === 'bld-1' && fr.feeTypeId === 'ft-2')!
    const feeRuleMaintenanceBld1 = this.data!.feeRules.find((fr) => fr.buildingId === 'bld-1' && fr.feeTypeId === 'ft-3')!
    const feeRuleMonthlyBld2 = this.data!.feeRules.find((fr) => fr.buildingId === 'bld-2' && fr.feeTypeId === 'ft-1')!
    const feeRuleRepairBld2 = this.data!.feeRules.find((fr) => fr.buildingId === 'bld-2' && fr.feeTypeId === 'ft-2')!

    const apartmentsBld1 = this.data!.apartments.filter((a) => a.buildingId === 'bld-1')
    const apartmentsBld2 = this.data!.apartments.filter((a) => a.buildingId === 'bld-2')

    // Generate monthly assessments for last 6 months
    for (let monthOffset = 5; monthOffset >= 0; monthOffset--) {
      const periodDate = new Date()
      periodDate.setMonth(periodDate.getMonth() - monthOffset)
      const period = `${periodDate.getFullYear()}-${String(periodDate.getMonth() + 1).padStart(2, '0')}`
      const periodStart = `${periodDate.getFullYear()}-${String(periodDate.getMonth() + 1).padStart(2, '0')}-01`
      const periodEnd = new Date(periodDate.getFullYear(), periodDate.getMonth() + 1, 0).toISOString().split('T')[0]!

      // Building 1 - Monthly fee
      const assessmentMonthly1: Assessment = {
        id: `asm-m1-${period}`,
        buildingId: 'bld-1',
        feeTypeId: 'ft-1',
        feeRuleId: feeRuleMonthlyBld1.id,
        period,
        periodStart,
        periodEnd,
        status: monthOffset === 0 ? 'published' : 'closed',
        totalAmount: 0,
        amount: 0,
        balance: 0,
        paidAmount: 0,
        items: [] as AssessmentItem[],
        generatedAt: now,
        publishedAt: monthOffset > 0 ? now : undefined,
        closedAt: monthOffset > 0 ? now : undefined,
        createdAt: now,
        updatedAt: now,
      }

      let totalMonthly1 = 0
      for (const apt of apartmentsBld1) {
        const ownerId = apt.ownerIds[0] || 'own-1'
        const amount = Math.round((feeRuleMonthlyBld1.amountPerIdealPart || 0) * apt.idealParts / 1000000)
        totalMonthly1 += amount
        const item: AssessmentItem = {
          id: `ai-m1-${apt.id}-${period}`,
          assessmentId: assessmentMonthly1.id,
          apartmentId: apt.id,
          ownerId,
          amount,
          paidAmount: monthOffset > 0 ? amount : Math.floor(Math.random() * amount),
          balance: monthOffset > 0 ? 0 : amount - Math.floor(Math.random() * amount),
          calculationDetails: {
            method: 'ideal_parts',
            baseValue: apt.idealParts / 1000000,
            rate: feeRuleMonthlyBld1.amountPerIdealPart || 0,
            idealParts: apt.idealParts / 1000000,
          },
          createdAt: now,
          updatedAt: now,
        }
        assessmentMonthly1.items.push(item)
        assessmentItems.push(item)
      }
      assessmentMonthly1.totalAmount = totalMonthly1
      assessments.push(assessmentMonthly1)

      // Building 1 - Repair fund
      const assessmentRepair1: Assessment = {
        id: `asm-r1-${period}`,
        buildingId: 'bld-1',
        feeTypeId: 'ft-2',
        feeRuleId: feeRuleRepairBld1.id,
        period,
        periodStart,
        periodEnd,
        status: monthOffset === 0 ? 'published' : 'closed',
        totalAmount: 0,
        amount: 0,
        balance: 0,
        paidAmount: 0,
        items: [] as AssessmentItem[],
        generatedAt: now,
        publishedAt: monthOffset > 0 ? now : undefined,
        closedAt: monthOffset > 0 ? now : undefined,
        createdAt: now,
        updatedAt: now,
      }

      let totalRepair1 = 0
      for (const apt of apartmentsBld1) {
        const ownerId = apt.ownerIds[0] || 'own-1'
        const amount = Math.round((feeRuleRepairBld1.amountPerIdealPart || 0) * apt.idealParts / 1000000)
        totalRepair1 += amount
        const item: AssessmentItem = {
          id: `ai-r1-${apt.id}-${period}`,
          assessmentId: assessmentRepair1.id,
          apartmentId: apt.id,
          ownerId,
          amount,
          paidAmount: monthOffset > 0 ? amount : Math.floor(Math.random() * amount),
          balance: monthOffset > 0 ? 0 : amount - Math.floor(Math.random() * amount),
          calculationDetails: {
            method: 'ideal_parts',
            baseValue: apt.idealParts / 1000000,
            rate: feeRuleRepairBld1.amountPerIdealPart || 0,
            idealParts: apt.idealParts / 1000000,
          },
          createdAt: now,
          updatedAt: now,
        }
        assessmentRepair1.items.push(item)
        assessmentItems.push(item)
      }
      assessmentRepair1.totalAmount = totalRepair1
      assessments.push(assessmentRepair1)

      // Building 1 - Maintenance
      const assessmentMaint1: Assessment = {
        id: `asm-ma1-${period}`,
        buildingId: 'bld-1',
        feeTypeId: 'ft-3',
        feeRuleId: feeRuleMaintenanceBld1.id,
        period,
        periodStart,
        periodEnd,
        status: monthOffset === 0 ? 'published' : 'closed',
        totalAmount: 0,
        amount: 0,
        balance: 0,
        paidAmount: 0,
        items: [] as AssessmentItem[],
        generatedAt: now,
        publishedAt: monthOffset > 0 ? now : undefined,
        closedAt: monthOffset > 0 ? now : undefined,
        createdAt: now,
        updatedAt: now,
      }

      let totalMaint1 = 0
      for (const apt of apartmentsBld1) {
        const ownerId = apt.ownerIds[0] || 'own-1'
        const amount = feeRuleMaintenanceBld1.fixedAmount || 0
        totalMaint1 += amount
        const item: AssessmentItem = {
          id: `ai-ma1-${apt.id}-${period}`,
          assessmentId: assessmentMaint1.id,
          apartmentId: apt.id,
          ownerId,
          amount,
          paidAmount: monthOffset > 0 ? amount : Math.floor(Math.random() * amount),
          balance: monthOffset > 0 ? 0 : amount - Math.floor(Math.random() * amount),
          calculationDetails: {
            method: 'fixed',
            baseValue: 1,
            rate: amount,
            fixedAmount: amount,
          },
          createdAt: now,
          updatedAt: now,
        }
        assessmentMaint1.items.push(item)
        assessmentItems.push(item)
      }
      assessmentMaint1.totalAmount = totalMaint1
      assessments.push(assessmentMaint1)

      // Building 2 - Monthly fee
      const assessmentMonthly2: Assessment = {
        id: `asm-m2-${period}`,
        buildingId: 'bld-2',
        feeTypeId: 'ft-1',
        feeRuleId: feeRuleMonthlyBld2.id,
        period,
        periodStart,
        periodEnd,
        status: monthOffset === 0 ? 'published' : 'closed',
        totalAmount: 0,
        amount: 0,
        balance: 0,
        paidAmount: 0,
        items: [] as AssessmentItem[],
        generatedAt: now,
        publishedAt: monthOffset > 0 ? now : undefined,
        closedAt: monthOffset > 0 ? now : undefined,
        createdAt: now,
        updatedAt: now,
      }

      let totalMonthly2 = 0
      for (const apt of apartmentsBld2) {
        const ownerId = apt.ownerIds[0] || 'own-1'
        const amount = Math.round((feeRuleMonthlyBld2.amountPerIdealPart || 0) * apt.idealParts / 1000000)
        totalMonthly2 += amount
        const item: AssessmentItem = {
          id: `ai-m2-${apt.id}-${period}`,
          assessmentId: assessmentMonthly2.id,
          apartmentId: apt.id,
          ownerId,
          amount,
          paidAmount: monthOffset > 0 ? amount : Math.floor(Math.random() * amount),
          balance: monthOffset > 0 ? 0 : amount - Math.floor(Math.random() * amount),
          calculationDetails: {
            method: 'ideal_parts',
            baseValue: apt.idealParts / 1000000,
            rate: feeRuleMonthlyBld2.amountPerIdealPart || 0,
            idealParts: apt.idealParts / 1000000,
          },
          createdAt: now,
          updatedAt: now,
        }
        assessmentMonthly2.items.push(item)
        assessmentItems.push(item)
      }
      assessmentMonthly2.totalAmount = totalMonthly2
      assessments.push(assessmentMonthly2)

      // Building 2 - Repair fund
      const assessmentRepair2: Assessment = {
        id: `asm-r2-${period}`,
        buildingId: 'bld-2',
        feeTypeId: 'ft-2',
        feeRuleId: feeRuleRepairBld2.id,
        period,
        periodStart,
        periodEnd,
        status: monthOffset === 0 ? 'published' : 'closed',
        totalAmount: 0,
        amount: 0,
        balance: 0,
        paidAmount: 0,
        items: [] as AssessmentItem[],
        generatedAt: now,
        publishedAt: monthOffset > 0 ? now : undefined,
        closedAt: monthOffset > 0 ? now : undefined,
        createdAt: now,
        updatedAt: now,
      }

      let totalRepair2 = 0
      for (const apt of apartmentsBld2) {
        const ownerId = apt.ownerIds[0] || 'own-1'
        const amount = Math.round((feeRuleRepairBld2.amountPerIdealPart || 0) * apt.idealParts / 1000000)
        totalRepair2 += amount
        const item: AssessmentItem = {
          id: `ai-r2-${apt.id}-${period}`,
          assessmentId: assessmentRepair2.id,
          apartmentId: apt.id,
          ownerId,
          amount,
          paidAmount: monthOffset > 0 ? amount : Math.floor(Math.random() * amount),
          balance: monthOffset > 0 ? 0 : amount - Math.floor(Math.random() * amount),
          calculationDetails: {
            method: 'ideal_parts',
            baseValue: apt.idealParts / 1000000,
            rate: feeRuleRepairBld2.amountPerIdealPart || 0,
            idealParts: apt.idealParts / 1000000,
          },
          createdAt: now,
          updatedAt: now,
        }
        assessmentRepair2.items.push(item)
        assessmentItems.push(item)
      }
      assessmentRepair2.totalAmount = totalRepair2
      assessments.push(assessmentRepair2)
    }

    this.data!.assessments = assessments
    this.data!.assessmentItems = assessmentItems

    // Generate sample payments for paid assessments
    const paidItems = assessmentItems.filter((ai) => ai.paidAmount > 0)
    for (const item of paidItems) {
      const payment: Payment = {
        id: `pay-${item.id}`,
        buildingId: item.assessmentId.startsWith('asm-m1') || item.assessmentId.startsWith('asm-r1') || item.assessmentId.startsWith('asm-ma1') ? 'bld-1' : 'bld-2',
        apartmentId: item.apartmentId,
        ownerId: item.ownerId,
        amount: item.paidAmount,
        paymentDate: item.assessmentId.includes('2024-01') ? '2024-01-15' : item.assessmentId.includes('2024-02') ? '2024-02-15' : item.assessmentId.includes('2024-03') ? '2024-03-15' : item.assessmentId.includes('2024-04') ? '2024-04-15' : item.assessmentId.includes('2024-05') ? '2024-05-15' : '2024-06-15',
        paymentMethod: Math.random() > 0.5 ? 'bank_transfer' : 'cash',
        reference: `INV-${item.assessmentId}-${item.apartmentId}`,
        status: 'completed',
        allocations: [],
        cashAccountId: item.assessmentId.startsWith('asm-m1') || item.assessmentId.startsWith('asm-r1') || item.assessmentId.startsWith('asm-ma1') ? 'acc-2' : 'acc-6',
        receivedBy: 'usr-cashier',
        createdAt: now,
        updatedAt: now,
      }
      payments.push(payment)

      const allocation: PaymentAllocation = {
        id: `pa-${item.id}`,
        paymentId: payment.id,
        assessmentItemId: item.id,
        amount: item.paidAmount,
        allocatedAt: payment.paymentDate,
        isManual: false,
      }
      paymentAllocations.push(allocation)
      payment.allocations.push(allocation)

      const account = this.data!.cashAccounts.find((ca) => ca.id === payment.cashAccountId)!
      const transaction: Transaction = {
        id: `txn-${payment.id}`,
        cashAccountId: payment.cashAccountId,
        buildingId: payment.buildingId,
        type: 'income',
        amount: payment.amount,
        date: payment.paymentDate,
        description: `Плащане за ${item.assessmentId} - апарт. ${item.apartmentId}`,
        category: 'fee_payment',
        paymentId: payment.id,
        createdAt: now,
        updatedAt: now,
      }
      transactions.push(transaction)
      account.currentBalance += payment.amount
    }

    this.data!.payments = payments
    this.data!.paymentAllocations = paymentAllocations
    this.data!.transactions = transactions

    // Add expense transactions
    for (const expense of this.data!.expenses) {
      if (expense.status === 'paid' && expense.paymentId) {
        const account = this.data!.cashAccounts.find((ca) => ca.id === expense.cashAccountId)!
        const transaction: Transaction = {
          id: `txn-${expense.id}`,
          cashAccountId: expense.cashAccountId,
          buildingId: expense.buildingId,
          type: 'expense',
          amount: expense.totalAmount,
          date: expense.date,
          description: expense.description,
          category: expense.category,
          expenseId: expense.id,
          createdAt: now,
          updatedAt: now,
        }
        transactions.push(transaction)
        account.currentBalance -= expense.totalAmount
      }
    }
  }
}

export const dataService = new DataService()