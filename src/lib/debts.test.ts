import { describe, expect, it } from 'vitest'
import type { AppState, CashAccount, Payment } from '../types/entities'
import { accountFor, getDebts, reminderText } from './debts'
import * as ops from './operations'
import { getLedger } from './selectors'
import { applyOperation, emptyState, type Actor } from './tx'
import { formatCurrency } from './utils'

const manager: Actor = { id: 'manager', name: 'Домоуправител', role: 'property_manager' }
const base = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
const account = (id: string, type: CashAccount['type'], more: Partial<CashAccount> = {}): CashAccount => ({ ...base, id, buildingId: 'b', name: id, type, initialBalance: 0, isActive: true, ...more })

/** Apartment 10 owes an old and a new fee, apartment 2 a new one */
function fixture(): AppState {
  const apartment = { ...base, buildingId: 'b', floor: 1, area: 50, type: 'residential', status: 'occupied' } as const
  const assessment = { ...base, buildingId: 'b', feeTypeId: 'f', status: 'published', formula: '' } as const
  return {
    ...emptyState(),
    apartments: [{ ...apartment, id: 'a10', number: '10' }, { ...apartment, id: 'a2', number: '2' }, { ...apartment, id: 'a3', number: '3' }],
    feeTypes: [{ ...base, id: 'f', code: 'F', name: 'Поддръжка', category: 'monthly', defaultCalculationMethod: 'fixed', isActive: true }],
    assessments: [{ ...assessment, id: 'new', period: '2999-01', dueDate: '2999-01-31' }, { ...assessment, id: 'old', period: '2020-01', dueDate: '2020-01-31' }],
    assessmentItems: [
      { ...base, id: 'i1', assessmentId: 'new', apartmentId: 'a10', amount: 2000 }, { ...base, id: 'i2', assessmentId: 'old', apartmentId: 'a10', amount: 1000 },
      { ...base, id: 'i3', assessmentId: 'new', apartmentId: 'a2', amount: 500 },
    ],
    cashAccounts: [account('bank', 'bank', { bankName: 'Банка', iban: 'BG00TEST' }), account('cash', 'cash')],
  }
}
const debtsOf = (state: AppState) => getDebts(state, getLedger(state))
const payment = (state: AppState, apartmentId: string) => {
  const debt = debtsOf(state).find((d) => d.apartment.id === apartmentId)!
  return { apartmentId, payerName: 'Тест', amount: debt.amount, paymentDate: '2026-01-01', paymentMethod: 'cash', cashAccountId: 'cash', allocations: debt.charges.map((c) => ({ assessmentItemId: c.item.id, amount: c.due })) } as const
}
const pay = (state: AppState, input: ReturnType<typeof payment>) =>
  applyOperation(state, manager, (tx) => ops.registerPayment(tx, { ...input, allocations: [...input.allocations] })).state

describe('debts', () => {
  it('lists the apartments that owe money, in order of their number', () => {
    expect(debtsOf(fixture()).map((d) => [d.apartment.number, d.amount, d.overdue])).toEqual([['2', 500, 0], ['10', 3000, 1000]])
  })

  it('counts what was paid in advance', () => {
    const advance: Payment = { ...base, id: 'p', number: 'ПЛ-00001', buildingId: 'b', apartmentId: 'a10', payerName: '', amount: 2500, paymentDate: '2026-01-01', paymentMethod: 'cash', cashAccountId: 'cash', status: 'completed', allocations: [], receivedBy: '' }
    const debt = debtsOf({ ...fixture(), payments: [advance] })[1]!
    expect([debt.amount, debt.overdue, debt.credit]).toEqual([500, 500, 2500])
  })

  it('is gone after a payment, and the same payment is refused a second time', () => {
    const state = fixture()
    const input = payment(state, 'a10')
    const after = pay(state, input)
    expect(debtsOf(after).map((d) => d.apartment.number)).toEqual(['2'])
    expect(() => pay(after, input)).toThrow('по-голяма от задължението')
  })

  it('writes a reminder with every fee, its date and the bank account', () => {
    const state = fixture()
    const text = reminderText(state, debtsOf(state)[1]!)
    expect(text).toContain(`За ап. 10 има за плащане ${formatCurrency(3000)}`)
    expect(text.indexOf('януари 2020')).toBeLessThan(text.indexOf('януари 2999'))
    expect(text).toContain('срокът е изтекъл на 31.01.2020')
    expect(text).toContain('срок 31.01.2999')
    expect(text).toContain('Банка, BG00TEST\nОснование: ап. 10')
    expect(reminderText({ ...state, cashAccounts: [] }, debtsOf(state)[0]!)).toMatch(/Можете да платите в брой\.$/)
  })

  it('puts cash in a cash box and transfers in a bank account', () => {
    const state = fixture()
    expect([accountFor(state, 'b', 'cash')?.id, accountFor(state, 'b', 'bank_transfer')?.id]).toEqual(['cash', 'bank'])
    expect(accountFor({ cashAccounts: [account('closed', 'cash', { isActive: false })] }, 'b', 'cash')).toBeUndefined()
  })
})
