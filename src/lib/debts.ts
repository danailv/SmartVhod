import type { Apartment, AppState, CashAccount, Owner, PaymentMethod } from '../types/entities'
import { openCharges, type OpenCharge } from './operations'
import { apartmentOwners, type Ledger } from './selectors'
import { byNumber, formatCurrency, formatDate, formatPeriod, sum, today } from './utils'

export interface Debt {
  apartment: Apartment
  owners: Owner[]
  /** Unpaid charges, oldest first */
  charges: OpenCharge[]
  /** Money the apartment has already paid in advance */
  credit: number
  /** What is left to pay */
  amount: number
  overdue: number
}

/** Every apartment that owes money */
export function getDebts(state: AppState, ledger: Ledger): Debt[] {
  return [...state.apartments].sort(byNumber).flatMap((apartment) => {
    const charges = openCharges(state, ledger, apartment.id)
    const credit = ledger.creditByApartment.get(apartment.id) ?? 0
    const amount = sum(charges, (c) => c.due) - credit
    if (amount <= 0) return []
    const overdue = Math.min(amount, sum(charges.filter((c) => c.assessment.dueDate < today()), (c) => c.due))
    return [{ apartment, owners: apartmentOwners(state, apartment.id), charges, credit, amount, overdue }]
  })
}

/** Cash goes to a cash box, everything else to a bank account */
export function accountFor(state: Pick<AppState, 'cashAccounts'>, buildingId: string | undefined, method: PaymentMethod): CashAccount | undefined {
  const accounts = state.cashAccounts.filter((a) => a.buildingId === buildingId && a.isActive)
  return accounts.find((a) => a.type === (method === 'cash' ? 'cash' : 'bank')) ?? accounts[0]
}

/** Where people can transfer money to */
export const bankAccounts = (state: Pick<AppState, 'cashAccounts'>) => state.cashAccounts.filter((a) => a.type === 'bank' && a.isActive && a.iban)

export const chargeName = (state: Pick<AppState, 'feeTypes'>, { assessment }: OpenCharge) =>
  `${state.feeTypes.find((f) => f.id === assessment.feeTypeId)?.name ?? 'Такса'}, ${formatPeriod(assessment.period)}`

const MAX_LINES = 8

/** A message for the owner, ready to be pasted in a chat */
export function reminderText(state: AppState, { apartment, charges, credit, amount }: Debt): string {
  const lines = charges.slice(0, MAX_LINES).map((c) =>
    `• ${chargeName(state, c)}: ${formatCurrency(c.due)}, ${c.assessment.dueDate < today() ? 'срокът е изтекъл на' : 'срок'} ${formatDate(c.assessment.dueDate)}`)
  const rest = charges.slice(MAX_LINES)
  if (rest.length) lines.push(`• и още ${rest.length}: ${formatCurrency(sum(rest, (c) => c.due))}`)
  if (credit > 0) lines.push(`• платено авансово: -${formatCurrency(credit)}`)
  const banks = bankAccounts(state).filter((a) => a.buildingId === apartment.buildingId)
  return [
    `Здравейте! За ап. ${apartment.number} има за плащане ${formatCurrency(amount)}:`,
    ...lines,
    '',
    banks.length ? 'Можете да платите в брой или с банков превод:' : 'Можете да платите в брой.',
    ...banks.map((a) => [a.bankName, a.iban].filter(Boolean).join(', ')),
    ...(banks.length ? [`Основание: ап. ${apartment.number}`] : []),
  ].join('\n')
}
