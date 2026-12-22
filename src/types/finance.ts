export interface FinancialSummary {
  totalIncome: number
  totalExpenses: number
  netBalance: number
  outstandingReceivables: number
  cashOnHand: number
  repairFundBalance: number
  maintenanceFundBalance: number
  targetFundsBalance: number
  collectionRate: number
}

export interface MonthlyFinancialData {
  month: string
  income: number
  expenses: number
  balance: number
  collectionRate: number
}

export interface FeeTypeSummary {
  feeTypeId: string
  feeTypeName: string
  totalAssessed: number
  totalCollected: number
  outstanding: number
  collectionRate: number
}

export interface OwnerDebtSummary {
  ownerId: string
  ownerName: string
  apartmentNumber: string
  totalAssessed: number
  totalPaid: number
  balance: number
  oldestDebtDate?: string
  debtCount: number
}

export interface CashFlowData {
  date: string
  type: 'income' | 'expense'
  category: string
  amount: number
  balance: number
  description: string
}

export interface CollectionStatistics {
  period: string
  totalAssessed: number
  totalCollected: number
  collectionRate: number
  byFeeType: FeeTypeSummary[]
  byBuilding: BuildingCollectionSummary[]
}

export interface BuildingCollectionSummary {
  buildingId: string
  buildingName: string
  totalAssessed: number
  totalCollected: number
  collectionRate: number
}

export interface AgingReport {
  current: number
  days30: number
  days60: number
  days90: number
  days120Plus: number
  total: number
}

export interface PaymentMethodStats {
  method: string
  count: number
  totalAmount: number
  percentage: number
}

export interface ExpenseCategoryStats {
  category: string
  count: number
  totalAmount: number
  percentage: number
}

export interface AssessmentGenerationPreview {
  buildingId: string
  buildingName: string
  feeTypeId: string
  feeTypeName: string
  period: string
  totalApartments: number
  totalAmount: number
  items: AssessmentPreviewItem[]
}

export interface AssessmentPreviewItem {
  apartmentId: string
  apartmentNumber: string
  ownerName: string
  idealParts: number
  area: number
  personCount: number
  calculatedAmount: number
}

export interface TransferFormData {
  fromAccountId: string
  toAccountId: string
  amount: number
  date: string
  description: string
}

export interface ReceiptData {
  paymentId: string
  paymentNumber: string
  date: string
  payerName: string
  apartmentNumber: string
  buildingName: string
  amount: number
  paymentMethod: string
  allocations: ReceiptAllocation[]
  receivedBy: string
  cashAccountName: string
}

export interface ReceiptAllocation {
  assessmentPeriod: string
  feeTypeName: string
  amount: number
}

export interface ReportFilters {
  buildingId?: string
  dateFrom?: string
  dateTo?: string
  feeTypeId?: string
  apartmentId?: string
  ownerId?: string
  status?: string
  paymentMethod?: string
}