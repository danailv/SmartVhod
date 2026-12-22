import React, { createContext, useContext, useReducer, useEffect, type ReactNode } from 'react'
import { dataService } from '../lib/data-service'
import type {
  Building, Apartment, Owner, Resident, FeeType, FeeRule,
  Assessment, AssessmentItem, Payment, Expense, CashAccount, Transaction,
  Supplier, Meeting, Announcement, Complaint, Document,
  AuditLog, TargetFund, User, Entrance
} from '../types/entities'

interface DataState {
  buildings: Building[]
  apartments: Apartment[]
  owners: Owner[]
  residents: Resident[]
  feeTypes: FeeType[]
  feeRules: FeeRule[]
  assessments: Assessment[]
  assessmentItems: AssessmentItem[]
  payments: Payment[]
  expenses: Expense[]
  cashAccounts: CashAccount[]
  transactions: Transaction[]
  suppliers: Supplier[]
  meetings: Meeting[]
  announcements: Announcement[]
  complaints: Complaint[]
  documents: Document[]
  auditLogs: AuditLog[]
  targetFunds: TargetFund[]
  users: User[]
  entrances: Entrance[]
  loading: boolean
  error: string | null
}

type DataAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_ALL_DATA'; payload: Partial<DataState> }
  | { type: 'ADD_BUILDING'; payload: Building }
  | { type: 'UPDATE_BUILDING'; payload: Building }
  | { type: 'DELETE_BUILDING'; payload: string }
  | { type: 'ADD_APARTMENT'; payload: Apartment }
  | { type: 'UPDATE_APARTMENT'; payload: Apartment }
  | { type: 'DELETE_APARTMENT'; payload: string }
  | { type: 'ADD_OWNER'; payload: Owner }
  | { type: 'UPDATE_OWNER'; payload: Owner }
  | { type: 'DELETE_OWNER'; payload: string }
  | { type: 'ADD_RESIDENT'; payload: Resident }
  | { type: 'UPDATE_RESIDENT'; payload: Resident }
  | { type: 'DELETE_RESIDENT'; payload: string }
  | { type: 'ADD_FEE_TYPE'; payload: FeeType }
  | { type: 'UPDATE_FEE_TYPE'; payload: FeeType }
  | { type: 'DELETE_FEE_TYPE'; payload: string }
  | { type: 'ADD_FEE_RULE'; payload: FeeRule }
  | { type: 'UPDATE_FEE_RULE'; payload: FeeRule }
  | { type: 'DELETE_FEE_RULE'; payload: string }
  | { type: 'ADD_ASSESSMENT'; payload: Assessment }
  | { type: 'UPDATE_ASSESSMENT'; payload: Assessment }
  | { type: 'DELETE_ASSESSMENT'; payload: string }
  | { type: 'ADD_ASSESSMENT_ITEM'; payload: AssessmentItem }
  | { type: 'UPDATE_ASSESSMENT_ITEM'; payload: AssessmentItem }
  | { type: 'DELETE_ASSESSMENT_ITEM'; payload: string }
  | { type: 'ADD_PAYMENT'; payload: Payment }
  | { type: 'UPDATE_PAYMENT'; payload: Payment }
  | { type: 'DELETE_PAYMENT'; payload: string }
  | { type: 'ADD_EXPENSE'; payload: Expense }
  | { type: 'UPDATE_EXPENSE'; payload: Expense }
  | { type: 'DELETE_EXPENSE'; payload: string }
  | { type: 'ADD_CASH_ACCOUNT'; payload: CashAccount }
  | { type: 'UPDATE_CASH_ACCOUNT'; payload: CashAccount }
  | { type: 'DELETE_CASH_ACCOUNT'; payload: string }
  | { type: 'ADD_TRANSACTION'; payload: Transaction }
  | { type: 'ADD_SUPPLIER'; payload: Supplier }
  | { type: 'UPDATE_SUPPLIER'; payload: Supplier }
  | { type: 'DELETE_SUPPLIER'; payload: string }
  | { type: 'ADD_MEETING'; payload: Meeting }
  | { type: 'UPDATE_MEETING'; payload: Meeting }
  | { type: 'DELETE_MEETING'; payload: string }
  | { type: 'ADD_ANNOUNCEMENT'; payload: Announcement }
  | { type: 'UPDATE_ANNOUNCEMENT'; payload: Announcement }
  | { type: 'DELETE_ANNOUNCEMENT'; payload: string }
  | { type: 'ADD_COMPLAINT'; payload: Complaint }
  | { type: 'UPDATE_COMPLAINT'; payload: Complaint }
  | { type: 'DELETE_COMPLAINT'; payload: string }
  | { type: 'ADD_DOCUMENT'; payload: Document }
  | { type: 'UPDATE_DOCUMENT'; payload: Document }
  | { type: 'DELETE_DOCUMENT'; payload: string }
  | { type: 'ADD_AUDIT_LOG'; payload: AuditLog }
  | { type: 'ADD_TARGET_FUND'; payload: TargetFund }
  | { type: 'UPDATE_TARGET_FUND'; payload: TargetFund }
  | { type: 'DELETE_TARGET_FUND'; payload: string }
  | { type: 'ADD_USER'; payload: User }
  | { type: 'UPDATE_USER'; payload: User }
  | { type: 'DELETE_USER'; payload: string }
  | { type: 'ADD_ENTRANCE'; payload: Entrance }
  | { type: 'UPDATE_ENTRANCE'; payload: Entrance }
  | { type: 'DELETE_ENTRANCE'; payload: string }
  | { type: 'RESET_DATA' }

const initialState: DataState = {
  buildings: [],
  apartments: [],
  owners: [],
  residents: [],
  feeTypes: [],
  feeRules: [],
  assessments: [],
  assessmentItems: [],
  payments: [],
  expenses: [],
  cashAccounts: [],
  transactions: [],
  suppliers: [],
  meetings: [],
  announcements: [],
  complaints: [],
  documents: [],
  auditLogs: [],
  targetFunds: [],
  users: [],
  entrances: [],
  loading: true,
  error: null,
}

function dataReducer(state: DataState, action: DataAction): DataState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload }
    case 'SET_ERROR':
      return { ...state, error: action.payload }
    case 'SET_ALL_DATA':
      return { ...state, ...action.payload, loading: false }

    // Buildings
    case 'ADD_BUILDING':
      return { ...state, buildings: [...state.buildings, action.payload] }
    case 'UPDATE_BUILDING':
      return {
        ...state,
        buildings: state.buildings.map(b => b.id === action.payload.id ? action.payload : b)
      }
    case 'DELETE_BUILDING':
      return {
        ...state,
        buildings: state.buildings.filter(b => b.id !== action.payload)
      }

    // Apartments
    case 'ADD_APARTMENT':
      return { ...state, apartments: [...state.apartments, action.payload] }
    case 'UPDATE_APARTMENT':
      return {
        ...state,
        apartments: state.apartments.map(a => a.id === action.payload.id ? action.payload : a)
      }
    case 'DELETE_APARTMENT':
      return {
        ...state,
        apartments: state.apartments.filter(a => a.id !== action.payload)
      }

    // Owners
    case 'ADD_OWNER':
      return { ...state, owners: [...state.owners, action.payload] }
    case 'UPDATE_OWNER':
      return {
        ...state,
        owners: state.owners.map(o => o.id === action.payload.id ? action.payload : o)
      }
    case 'DELETE_OWNER':
      return {
        ...state,
        owners: state.owners.filter(o => o.id !== action.payload)
      }

    // Residents
    case 'ADD_RESIDENT':
      return { ...state, residents: [...state.residents, action.payload] }
    case 'UPDATE_RESIDENT':
      return {
        ...state,
        residents: state.residents.map(r => r.id === action.payload.id ? action.payload : r)
      }
    case 'DELETE_RESIDENT':
      return {
        ...state,
        residents: state.residents.filter(r => r.id !== action.payload)
      }

    // Fee Types
    case 'ADD_FEE_TYPE':
      return { ...state, feeTypes: [...state.feeTypes, action.payload] }
    case 'UPDATE_FEE_TYPE':
      return {
        ...state,
        feeTypes: state.feeTypes.map(f => f.id === action.payload.id ? action.payload : f)
      }
    case 'DELETE_FEE_TYPE':
      return {
        ...state,
        feeTypes: state.feeTypes.filter(f => f.id !== action.payload)
      }

    // Fee Rules
    case 'ADD_FEE_RULE':
      return { ...state, feeRules: [...state.feeRules, action.payload] }
    case 'UPDATE_FEE_RULE':
      return {
        ...state,
        feeRules: state.feeRules.map(f => f.id === action.payload.id ? action.payload : f)
      }
    case 'DELETE_FEE_RULE':
      return {
        ...state,
        feeRules: state.feeRules.filter(f => f.id !== action.payload)
      }

    // Assessments
    case 'ADD_ASSESSMENT':
      return { ...state, assessments: [...state.assessments, action.payload] }
    case 'UPDATE_ASSESSMENT':
      return {
        ...state,
        assessments: state.assessments.map(a => a.id === action.payload.id ? action.payload : a)
      }
    case 'DELETE_ASSESSMENT':
      return {
        ...state,
        assessments: state.assessments.filter(a => a.id !== action.payload)
      }

    // Assessment Items
    case 'ADD_ASSESSMENT_ITEM':
      return { ...state, assessmentItems: [...state.assessmentItems, action.payload] }
    case 'UPDATE_ASSESSMENT_ITEM':
      return {
        ...state,
        assessmentItems: state.assessmentItems.map(ai => ai.id === action.payload.id ? action.payload : ai)
      }
    case 'DELETE_ASSESSMENT_ITEM':
      return {
        ...state,
        assessmentItems: state.assessmentItems.filter(ai => ai.id !== action.payload)
      }

    // Payments
    case 'ADD_PAYMENT':
      return { ...state, payments: [...state.payments, action.payload] }
    case 'UPDATE_PAYMENT':
      return {
        ...state,
        payments: state.payments.map(p => p.id === action.payload.id ? action.payload : p)
      }
    case 'DELETE_PAYMENT':
      return {
        ...state,
        payments: state.payments.filter(p => p.id !== action.payload)
      }

    // Expenses
    case 'ADD_EXPENSE':
      return { ...state, expenses: [...state.expenses, action.payload] }
    case 'UPDATE_EXPENSE':
      return {
        ...state,
        expenses: state.expenses.map(e => e.id === action.payload.id ? action.payload : e)
      }
    case 'DELETE_EXPENSE':
      return {
        ...state,
        expenses: state.expenses.filter(e => e.id !== action.payload)
      }

    // Cash Accounts
    case 'ADD_CASH_ACCOUNT':
      return { ...state, cashAccounts: [...state.cashAccounts, action.payload] }
    case 'UPDATE_CASH_ACCOUNT':
      return {
        ...state,
        cashAccounts: state.cashAccounts.map(c => c.id === action.payload.id ? action.payload : c)
      }
    case 'DELETE_CASH_ACCOUNT':
      return {
        ...state,
        cashAccounts: state.cashAccounts.filter(c => c.id !== action.payload)
      }

    // Transactions
    case 'ADD_TRANSACTION':
      return { ...state, transactions: [...state.transactions, action.payload] }

    // Suppliers
    case 'ADD_SUPPLIER':
      return { ...state, suppliers: [...state.suppliers, action.payload] }
    case 'UPDATE_SUPPLIER':
      return {
        ...state,
        suppliers: state.suppliers.map(s => s.id === action.payload.id ? action.payload : s)
      }
    case 'DELETE_SUPPLIER':
      return {
        ...state,
        suppliers: state.suppliers.filter(s => s.id !== action.payload)
      }

    // Meetings
    case 'ADD_MEETING':
      return { ...state, meetings: [...state.meetings, action.payload] }
    case 'UPDATE_MEETING':
      return {
        ...state,
        meetings: state.meetings.map(m => m.id === action.payload.id ? action.payload : m)
      }
    case 'DELETE_MEETING':
      return {
        ...state,
        meetings: state.meetings.filter(m => m.id !== action.payload)
      }

    // Announcements
    case 'ADD_ANNOUNCEMENT':
      return { ...state, announcements: [...state.announcements, action.payload] }
    case 'UPDATE_ANNOUNCEMENT':
      return {
        ...state,
        announcements: state.announcements.map(a => a.id === action.payload.id ? action.payload : a)
      }
    case 'DELETE_ANNOUNCEMENT':
      return {
        ...state,
        announcements: state.announcements.filter(a => a.id !== action.payload)
      }

    // Complaints
    case 'ADD_COMPLAINT':
      return { ...state, complaints: [...state.complaints, action.payload] }
    case 'UPDATE_COMPLAINT':
      return {
        ...state,
        complaints: state.complaints.map(c => c.id === action.payload.id ? action.payload : c)
      }
    case 'DELETE_COMPLAINT':
      return {
        ...state,
        complaints: state.complaints.filter(c => c.id !== action.payload)
      }

    // Documents
    case 'ADD_DOCUMENT':
      return { ...state, documents: [...state.documents, action.payload] }
    case 'UPDATE_DOCUMENT':
      return {
        ...state,
        documents: state.documents.map(d => d.id === action.payload.id ? action.payload : d)
      }
    case 'DELETE_DOCUMENT':
      return {
        ...state,
        documents: state.documents.filter(d => d.id !== action.payload)
      }

    // Audit Logs
    case 'ADD_AUDIT_LOG':
      return { ...state, auditLogs: [action.payload, ...state.auditLogs] }

    // Target Funds
    case 'ADD_TARGET_FUND':
      return { ...state, targetFunds: [...state.targetFunds, action.payload] }
    case 'UPDATE_TARGET_FUND':
      return {
        ...state,
        targetFunds: state.targetFunds.map(f => f.id === action.payload.id ? action.payload : f)
      }
    case 'DELETE_TARGET_FUND':
      return {
        ...state,
        targetFunds: state.targetFunds.filter(f => f.id !== action.payload)
      }

    // Users
    case 'ADD_USER':
      return { ...state, users: [...state.users, action.payload] }
    case 'UPDATE_USER':
      return {
        ...state,
        users: state.users.map(u => u.id === action.payload.id ? action.payload : u)
      }
    case 'DELETE_USER':
      return {
        ...state,
        users: state.users.filter(u => u.id !== action.payload)
      }

    // Entrances
    case 'ADD_ENTRANCE':
      return { ...state, entrances: [...state.entrances, action.payload] }
    case 'UPDATE_ENTRANCE':
      return {
        ...state,
        entrances: state.entrances.map(e => e.id === action.payload.id ? action.payload : e)
      }
    case 'DELETE_ENTRANCE':
      return {
        ...state,
        entrances: state.entrances.filter(e => e.id !== action.payload)
      }

    case 'RESET_DATA':
      return initialState

    default:
      return state
  }
}

interface DataContextType extends DataState {
  // Buildings
  createBuilding: (data: Omit<Building, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Building>
  updateBuilding: (id: string, data: Partial<Building>) => Promise<Building>
  deleteBuilding: (id: string) => Promise<void>

  // Apartments
  createApartment: (data: Omit<Apartment, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Apartment>
  updateApartment: (id: string, data: Partial<Apartment>) => Promise<Apartment>
  deleteApartment: (id: string) => Promise<void>

  // Owners
  createOwner: (data: Omit<Owner, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Owner>
  updateOwner: (id: string, data: Partial<Owner>) => Promise<Owner>
  deleteOwner: (id: string) => Promise<void>

  // Residents
  createResident: (data: Omit<Resident, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Resident>
  updateResident: (id: string, data: Partial<Resident>) => Promise<Resident>
  deleteResident: (id: string) => Promise<void>

  // Fee Types
  createFeeType: (data: Omit<FeeType, 'id' | 'createdAt' | 'updatedAt'>) => Promise<FeeType>
  updateFeeType: (id: string, data: Partial<FeeType>) => Promise<FeeType>
  deleteFeeType: (id: string) => Promise<void>

  // Fee Rules
  createFeeRule: (data: Omit<FeeRule, 'id' | 'createdAt' | 'updatedAt'>) => Promise<FeeRule>
  updateFeeRule: (id: string, data: Partial<FeeRule>) => Promise<FeeRule>
  deleteFeeRule: (id: string) => Promise<void>

  // Assessments
  createAssessment: (data: Omit<Assessment, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Assessment>
  updateAssessment: (id: string, data: Partial<Assessment>) => Promise<Assessment>
  deleteAssessment: (id: string) => Promise<void>
  createAssessmentItem: (data: Omit<AssessmentItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<AssessmentItem>
  updateAssessmentItem: (id: string, data: Partial<AssessmentItem>) => Promise<AssessmentItem>
  deleteAssessmentItem: (id: string) => Promise<void>

  // Payments
  createPayment: (data: Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Payment>
  updatePayment: (id: string, data: Partial<Payment>) => Promise<Payment>
  deletePayment: (id: string) => Promise<void>

  // Expenses
  createExpense: (data: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Expense>
  updateExpense: (id: string, data: Partial<Expense>) => Promise<Expense>
  deleteExpense: (id: string) => Promise<void>

  // Cash Accounts
  createCashAccount: (data: Omit<CashAccount, 'id' | 'createdAt' | 'updatedAt'>) => Promise<CashAccount>
  updateCashAccount: (id: string, data: Partial<CashAccount>) => Promise<CashAccount>
  deleteCashAccount: (id: string) => Promise<void>

  // Transactions
  createTransaction: (data: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Transaction>

  // Suppliers
  createSupplier: (data: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Supplier>
  updateSupplier: (id: string, data: Partial<Supplier>) => Promise<Supplier>
  deleteSupplier: (id: string) => Promise<void>

  // Meetings
  createMeeting: (data: Omit<Meeting, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Meeting>
  updateMeeting: (id: string, data: Partial<Meeting>) => Promise<Meeting>
  deleteMeeting: (id: string) => Promise<void>

  // Announcements
  createAnnouncement: (data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Announcement>
  updateAnnouncement: (id: string, data: Partial<Announcement>) => Promise<Announcement>
  deleteAnnouncement: (id: string) => Promise<void>

  // Complaints
  createComplaint: (data: Omit<Complaint, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Complaint>
  updateComplaint: (id: string, data: Partial<Complaint>) => Promise<Complaint>
  deleteComplaint: (id: string) => Promise<void>

  // Documents
  createDocument: (data: Omit<Document, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Document>
  updateDocument: (id: string, data: Partial<Document>) => Promise<Document>
  deleteDocument: (id: string) => Promise<void>

  // Target Funds
  createTargetFund: (data: Omit<TargetFund, 'id' | 'createdAt' | 'updatedAt'>) => Promise<TargetFund>
  updateTargetFund: (id: string, data: Partial<TargetFund>) => Promise<TargetFund>
  deleteTargetFund: (id: string) => Promise<void>

  // Entrances
  createEntrance: (data: Omit<Entrance, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Entrance>
  updateEntrance: (id: string, data: Partial<Entrance>) => Promise<Entrance>
  deleteEntrance: (id: string) => Promise<void>

  // Financial Summary
  getFinancialSummary: (buildingId?: string) => {
    totalAssessed: number
    totalCollected: number
    totalExpenses: number
    balance: number
    outstanding: number
    collectionRate: number
  }

  // Refresh data
  refresh: () => Promise<void>

  // Reset data
  reset: () => Promise<void>
}

const DataContext = createContext<DataContextType | undefined>(undefined)

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(dataReducer, initialState)

  // Load initial data
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    dispatch({ type: 'SET_LOADING', payload: true })
    try {
      const data = await dataService.getAllData()
      dispatch({ type: 'SET_ALL_DATA', payload: data })
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Грешка при зареждане на данните' })
    }
  }

  const refresh = async () => {
    await loadData()
  }

  // Building actions
  const createBuilding = async (data: Omit<Building, 'id' | 'createdAt' | 'updatedAt'>) => {
    const building = await dataService.createBuilding(data)
    dispatch({ type: 'ADD_BUILDING', payload: building })
    return building
  }

  const updateBuilding = async (id: string, data: Partial<Building>) => {
    const building = await dataService.updateBuilding(id, data)
    dispatch({ type: 'UPDATE_BUILDING', payload: building })
    return building
  }

  const deleteBuilding = async (id: string) => {
    await dataService.deleteBuilding(id)
    dispatch({ type: 'DELETE_BUILDING', payload: id })
  }

  // Apartment actions
  const createApartment = async (data: Omit<Apartment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const apartment = await dataService.createApartment(data)
    dispatch({ type: 'ADD_APARTMENT', payload: apartment })
    return apartment
  }

  const updateApartment = async (id: string, data: Partial<Apartment>) => {
    const apartment = await dataService.updateApartment(id, data)
    dispatch({ type: 'UPDATE_APARTMENT', payload: apartment })
    return apartment
  }

  const deleteApartment = async (id: string) => {
    await dataService.deleteApartment(id)
    dispatch({ type: 'DELETE_APARTMENT', payload: id })
  }

  // Owner actions
  const createOwner = async (data: Omit<Owner, 'id' | 'createdAt' | 'updatedAt'>) => {
    const owner = await dataService.createOwner(data)
    dispatch({ type: 'ADD_OWNER', payload: owner })
    return owner
  }

  const updateOwner = async (id: string, data: Partial<Owner>) => {
    const owner = await dataService.updateOwner(id, data)
    dispatch({ type: 'UPDATE_OWNER', payload: owner })
    return owner
  }

  const deleteOwner = async (id: string) => {
    await dataService.deleteOwner(id)
    dispatch({ type: 'DELETE_OWNER', payload: id })
  }

  // Resident actions
  const createResident = async (data: Omit<Resident, 'id' | 'createdAt' | 'updatedAt'>) => {
    const resident = await dataService.createResident(data)
    dispatch({ type: 'ADD_RESIDENT', payload: resident })
    return resident
  }

  const updateResident = async (id: string, data: Partial<Resident>) => {
    const resident = await dataService.updateResident(id, data)
    dispatch({ type: 'UPDATE_RESIDENT', payload: resident })
    return resident
  }

  const deleteResident = async (id: string) => {
    await dataService.deleteResident(id)
    dispatch({ type: 'DELETE_RESIDENT', payload: id })
  }

  // Fee Type actions
  const createFeeType = async (data: Omit<FeeType, 'id' | 'createdAt' | 'updatedAt'>) => {
    const feeType = await dataService.createFeeType(data)
    dispatch({ type: 'ADD_FEE_TYPE', payload: feeType })
    return feeType
  }

  const updateFeeType = async (id: string, data: Partial<FeeType>) => {
    const feeType = await dataService.updateFeeType(id, data)
    dispatch({ type: 'UPDATE_FEE_TYPE', payload: feeType })
    return feeType
  }

  const deleteFeeType = async (id: string) => {
    await dataService.deleteFeeType(id)
    dispatch({ type: 'DELETE_FEE_TYPE', payload: id })
  }

  // Fee Rule actions
  const createFeeRule = async (data: Omit<FeeRule, 'id' | 'createdAt' | 'updatedAt'>) => {
    const feeRule = await dataService.createFeeRule(data)
    dispatch({ type: 'ADD_FEE_RULE', payload: feeRule })
    return feeRule
  }

  const updateFeeRule = async (id: string, data: Partial<FeeRule>) => {
    const feeRule = await dataService.updateFeeRule(id, data)
    dispatch({ type: 'UPDATE_FEE_RULE', payload: feeRule })
    return feeRule
  }

  const deleteFeeRule = async (id: string) => {
    await dataService.deleteFeeRule(id)
    dispatch({ type: 'DELETE_FEE_RULE', payload: id })
  }

  // Assessment actions
  const createAssessment = async (data: Omit<Assessment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const assessment = await dataService.createAssessment(data)
    dispatch({ type: 'ADD_ASSESSMENT', payload: assessment })
    return assessment
  }

  const updateAssessment = async (id: string, data: Partial<Assessment>) => {
    const assessment = await dataService.updateAssessment(id, data)
    dispatch({ type: 'UPDATE_ASSESSMENT', payload: assessment })
    return assessment
  }

  const deleteAssessment = async (id: string) => {
    await dataService.deleteAssessment(id)
    dispatch({ type: 'DELETE_ASSESSMENT', payload: id })
  }

  // Assessment Item actions
  const createAssessmentItem = async (data: Omit<AssessmentItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    const item = await dataService.createAssessmentItem(data)
    dispatch({ type: 'ADD_ASSESSMENT_ITEM', payload: item })
    return item
  }

  const updateAssessmentItem = async (id: string, data: Partial<AssessmentItem>) => {
    const item = await dataService.updateAssessmentItem(id, data)
    dispatch({ type: 'UPDATE_ASSESSMENT_ITEM', payload: item })
    return item
  }

  const deleteAssessmentItem = async (id: string) => {
    await dataService.deleteAssessmentItem(id)
    dispatch({ type: 'DELETE_ASSESSMENT_ITEM', payload: id })
  }

  // Payment actions
  const createPayment = async (data: Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const payment = await dataService.createPayment(data)
    dispatch({ type: 'ADD_PAYMENT', payload: payment })
    return payment
  }

  const updatePayment = async (id: string, data: Partial<Payment>) => {
    const payment = await dataService.updatePayment(id, data)
    dispatch({ type: 'UPDATE_PAYMENT', payload: payment })
    return payment
  }

  const deletePayment = async (id: string) => {
    await dataService.deletePayment(id)
    dispatch({ type: 'DELETE_PAYMENT', payload: id })
  }

  // Expense actions
  const createExpense = async (data: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>) => {
    const expense = await dataService.createExpense(data)
    dispatch({ type: 'ADD_EXPENSE', payload: expense })
    return expense
  }

  const updateExpense = async (id: string, data: Partial<Expense>) => {
    const expense = await dataService.updateExpense(id, data)
    dispatch({ type: 'UPDATE_EXPENSE', payload: expense })
    return expense
  }

  const deleteExpense = async (id: string) => {
    await dataService.deleteExpense(id)
    dispatch({ type: 'DELETE_EXPENSE', payload: id })
  }

  // Cash Account actions
  const createCashAccount = async (data: Omit<CashAccount, 'id' | 'createdAt' | 'updatedAt'>) => {
    const account = await dataService.createCashAccount(data)
    dispatch({ type: 'ADD_CASH_ACCOUNT', payload: account })
    return account
  }

  const updateCashAccount = async (id: string, data: Partial<CashAccount>) => {
    const account = await dataService.updateCashAccount(id, data)
    dispatch({ type: 'UPDATE_CASH_ACCOUNT', payload: account })
    return account
  }

  const deleteCashAccount = async (id: string) => {
    await dataService.deleteCashAccount(id)
    dispatch({ type: 'DELETE_CASH_ACCOUNT', payload: id })
  }

  // Transaction actions
  const createTransaction = async (data: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>) => {
    const transaction = await dataService.createTransaction(data)
    dispatch({ type: 'ADD_TRANSACTION', payload: transaction })
    return transaction
  }

  // Supplier actions
  const createSupplier = async (data: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>) => {
    const supplier = await dataService.createSupplier(data)
    dispatch({ type: 'ADD_SUPPLIER', payload: supplier })
    return supplier
  }

  const updateSupplier = async (id: string, data: Partial<Supplier>) => {
    const supplier = await dataService.updateSupplier(id, data)
    dispatch({ type: 'UPDATE_SUPPLIER', payload: supplier })
    return supplier
  }

  const deleteSupplier = async (id: string) => {
    await dataService.deleteSupplier(id)
    dispatch({ type: 'DELETE_SUPPLIER', payload: id })
  }

  // Meeting actions
  const createMeeting = async (data: Omit<Meeting, 'id' | 'createdAt' | 'updatedAt'>) => {
    const meeting = await dataService.createMeeting(data)
    dispatch({ type: 'ADD_MEETING', payload: meeting })
    return meeting
  }

  const updateMeeting = async (id: string, data: Partial<Meeting>) => {
    const meeting = await dataService.updateMeeting(id, data)
    dispatch({ type: 'UPDATE_MEETING', payload: meeting })
    return meeting
  }

  const deleteMeeting = async (id: string) => {
    await dataService.deleteMeeting(id)
    dispatch({ type: 'DELETE_MEETING', payload: id })
  }

  // Announcement actions
  const createAnnouncement = async (data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>) => {
    const announcement = await dataService.createAnnouncement(data)
    dispatch({ type: 'ADD_ANNOUNCEMENT', payload: announcement })
    return announcement
  }

  const updateAnnouncement = async (id: string, data: Partial<Announcement>) => {
    const announcement = await dataService.updateAnnouncement(id, data)
    dispatch({ type: 'UPDATE_ANNOUNCEMENT', payload: announcement })
    return announcement
  }

  const deleteAnnouncement = async (id: string) => {
    await dataService.deleteAnnouncement(id)
    dispatch({ type: 'DELETE_ANNOUNCEMENT', payload: id })
  }

  // Complaint actions
  const createComplaint = async (data: Omit<Complaint, 'id' | 'createdAt' | 'updatedAt'>) => {
    const complaint = await dataService.createComplaint(data)
    dispatch({ type: 'ADD_COMPLAINT', payload: complaint })
    return complaint
  }

  const updateComplaint = async (id: string, data: Partial<Complaint>) => {
    const complaint = await dataService.updateComplaint(id, data)
    dispatch({ type: 'UPDATE_COMPLAINT', payload: complaint })
    return complaint
  }

  const deleteComplaint = async (id: string) => {
    await dataService.deleteComplaint(id)
    dispatch({ type: 'DELETE_COMPLAINT', payload: id })
  }

  // Document actions
  const createDocument = async (data: Omit<Document, 'id' | 'createdAt' | 'updatedAt'>) => {
    const document = await dataService.createDocument(data)
    dispatch({ type: 'ADD_DOCUMENT', payload: document })
    return document
  }

  const updateDocument = async (id: string, data: Partial<Document>) => {
    const document = await dataService.updateDocument(id, data)
    dispatch({ type: 'UPDATE_DOCUMENT', payload: document })
    return document
  }

  const deleteDocument = async (id: string) => {
    await dataService.deleteDocument(id)
    dispatch({ type: 'DELETE_DOCUMENT', payload: id })
  }

  // Target Fund actions
  const createTargetFund = async (data: Omit<TargetFund, 'id' | 'createdAt' | 'updatedAt'>) => {
    const fund = await dataService.createTargetFund(data)
    dispatch({ type: 'ADD_TARGET_FUND', payload: fund })
    return fund
  }

  const updateTargetFund = async (id: string, data: Partial<TargetFund>) => {
    const fund = await dataService.updateTargetFund(id, data)
    dispatch({ type: 'UPDATE_TARGET_FUND', payload: fund })
    return fund
  }

  const deleteTargetFund = async (id: string) => {
    await dataService.deleteTargetFund(id)
    dispatch({ type: 'DELETE_TARGET_FUND', payload: id })
  }

  // Entrance actions
  const createEntrance = async (data: Omit<Entrance, 'id' | 'createdAt' | 'updatedAt'>) => {
    const entrance = await dataService.createEntrance(data)
    dispatch({ type: 'ADD_ENTRANCE', payload: entrance })
    return entrance
  }

  const updateEntrance = async (id: string, data: Partial<Entrance>) => {
    const entrance = await dataService.updateEntrance(id, data)
    dispatch({ type: 'UPDATE_ENTRANCE', payload: entrance })
    return entrance
  }

  const deleteEntrance = async (id: string) => {
    await dataService.deleteEntrance(id)
    dispatch({ type: 'DELETE_ENTRANCE', payload: id })
  }

  // Financial Summary
  const getFinancialSummary = (buildingId?: string) => {
    const assessments = buildingId
      ? state.assessments.filter(a => a.buildingId === buildingId)
      : state.assessments
    const payments = buildingId
      ? state.payments.filter(p => p.buildingId === buildingId)
      : state.payments
    const expenses = buildingId
      ? state.expenses.filter(e => e.buildingId === buildingId)
      : state.expenses

    const totalAssessed = assessments.reduce((sum, a) => sum + a.amount, 0)
    const totalCollected = payments
      .filter(p => p.status === 'completed')
      .reduce((sum, p) => sum + p.amount, 0)
    const totalExpenses = expenses
      .filter(e => e.status === 'paid')
      .reduce((sum, e) => sum + e.amount, 0)
    const balance = totalCollected - totalExpenses
    const outstanding = assessments
      .filter(a => a.status !== 'paid' && a.status !== 'cancelled')
      .reduce((sum, a) => sum + a.balance, 0)
    const collectionRate = totalAssessed > 0 ? (totalCollected / totalAssessed) * 100 : 0

    return {
      totalAssessed,
      totalCollected,
      totalExpenses,
      balance,
      outstanding,
      collectionRate,
    }
  }

  const value: DataContextType = {
    ...state,
    createBuilding,
    updateBuilding,
    deleteBuilding,
    createApartment,
    updateApartment,
    deleteApartment,
    createOwner,
    updateOwner,
    deleteOwner,
    createResident,
    updateResident,
    deleteResident,
    createFeeType,
    updateFeeType,
    deleteFeeType,
    createFeeRule,
    updateFeeRule,
    deleteFeeRule,
    createAssessment,
    updateAssessment,
    deleteAssessment,
    createAssessmentItem,
    updateAssessmentItem,
    deleteAssessmentItem,
    createPayment,
    updatePayment,
    deletePayment,
    createExpense,
    updateExpense,
    deleteExpense,
    createCashAccount,
    updateCashAccount,
    deleteCashAccount,
    createTransaction,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    createComplaint,
    updateComplaint,
    deleteComplaint,
    createDocument,
    updateDocument,
    deleteDocument,
    createTargetFund,
    updateTargetFund,
    deleteTargetFund,
    createEntrance,
    updateEntrance,
    deleteEntrance,
    getFinancialSummary,
    refresh,
    reset: async () => {
      await dataService.reset()
      dispatch({ type: 'RESET_DATA' })
    },
  }

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  )
}

export function useData() {
  const context = useContext(DataContext)
  if (!context) {
    throw new Error('useData must be used within a DataProvider')
  }
  return context
}