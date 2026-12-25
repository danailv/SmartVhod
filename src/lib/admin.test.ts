import { beforeEach, describe, expect, it } from 'vitest'
import type { AppState } from '../types/entities'
import * as admin from './admin'
import { registerPayment, stornoPayment } from './operations'
import { createSampleData } from './sample-data'
import { apartmentBalance, getLedger } from './selectors'
import { applyOperation, type Actor, type Tx } from './tx'
import { sum, today } from './utils'

const boss: Actor = { id: 'admin', name: 'Админ', role: 'system_admin' }
let state: AppState
/** Runs one action and checks that it left a line in the audit log */
function run<T>(operation: (tx: Tx) => T): T {
  const result = applyOperation(state, boss, operation)
  expect(result.state.auditLogs.length).toBeGreaterThan(0)
  expect(result.state.auditLogs.at(-1)).toMatchObject({ userId: 'admin' })
  expect(state.auditLogs).not.toContain(result.state.auditLogs.at(-1))
  state = result.state
  return result.value
}
const balance = (id: string) => getLedger(state).balanceByAccount.get(id)
const owes = (id: string) => apartmentBalance(getLedger(state), id)
const pay = (amount = 1000) => run((tx) => registerPayment(tx, { apartmentId: 'apt-2', payerName: 'Тест', amount, paymentDate: today(), paymentMethod: 'cash', cashAccountId: 'acc-1' }))
const last = () => state.auditLogs.at(-1)!

beforeEach(() => { state = createSampleData() })

describe('deleting forever', () => {
  it('removes a payment with its money and keeps what it was in the audit log', () => {
    const cash = balance('acc-1'), debt = owes('apt-2')
    const payment = pay()
    run((tx) => admin.deleteForever(tx, 'payments', [payment.id], 'грешка'))
    expect(state.payments.some((p) => p.id === payment.id)).toBe(false)
    expect(state.transactions.some((t) => t.paymentId === payment.id)).toBe(false)
    expect([balance('acc-1'), owes('apt-2')]).toEqual([cash, debt])
    expect(last()).toMatchObject({ action: 'delete', entityType: 'payments', oldValues: { number: payment.number, amount: 1000, payerName: 'Тест' }, newValues: { reason: 'грешка' } })
    // The number is not given to another payment
    expect(pay().number).not.toBe(payment.number)
  })

  it('writes one line for each record, also for those that go together with another', () => {
    const before = state.auditLogs.length, payments = state.payments.filter((p) => p.apartmentId === 'apt-2').length
    expect(payments).toBeGreaterThan(0)
    state.cashAccounts = state.cashAccounts.map((a) => ({ ...a, initialBalance: 100_000_000 }))
    run((tx) => admin.deleteForever(tx, 'apartments', ['apt-2'], 'грешка'))
    expect(state.auditLogs.length - before).toBe(payments + 1)
    expect(admin.findProblems(state).filter((p) => p.fix)).toEqual([])
  })

  it('does not take more out of an account than it has', () => {
    const payment = pay(5000)
    state.cashAccounts = state.cashAccounts.map((a) => (a.id === 'acc-1' ? { ...a, initialBalance: a.initialBalance - balance('acc-1')! } : a))
    expect(() => run((tx) => admin.deleteForever(tx, 'payments', [payment.id], 'грешка'))).toThrow('отрицателна наличност')
  })

  it('leaves no loose ends for any kind of record', () => {
    state.cashAccounts = state.cashAccounts.map((a) => ({ ...a, initialBalance: 100_000_000 }))
    const before = admin.findProblems(state).length
    for (const kind of admin.DELETABLE) {
      if (kind === 'cashAccounts') continue
      for (const { id } of admin.deletableRecords(state, kind)) {
        if (kind === 'owners' && state.users.some((u) => u.ownerId === id)) continue
        if (kind === 'residents' && state.users.some((u) => u.residentId === id)) continue
        run((tx) => admin.deleteForever(tx, kind, [id], 'тест'))
      }
    }
    expect(admin.findProblems(state).length).toBeLessThanOrEqual(before)
    expect([state.payments, state.assessments, state.assessmentItems, state.votes, state.feeRules].map((rows) => rows.length)).toEqual([0, 0, 0, 0, 0])
  })

  it('does not delete a movement that belongs to a payment', () => {
    const { id } = state.transactions.find((t) => t.paymentId)!
    expect(() => run((tx) => admin.deleteForever(tx, 'transactions', [id], 'тест'))).toThrow('част от плащане')
  })
})

describe('correcting a payment', () => {
  it('moves the money and records the old and the new values', () => {
    const payment = pay(), cash = balance('acc-1')!, bank = balance('acc-2')!
    const { payerName, paymentDate, paymentMethod, reference } = payment
    run((tx) => admin.editPayment(tx, payment.id, { payerName, paymentDate, paymentMethod, reference, amount: 400, cashAccountId: 'acc-2' }, 'сгрешена сума'))
    const saved = state.payments.find((p) => p.id === payment.id)!
    expect(saved.amount).toBe(400)
    expect(sum(saved.allocations, (a) => a.amount)).toBeLessThanOrEqual(400)
    expect([balance('acc-1'), balance('acc-2')]).toEqual([cash - 1000, bank + 400])
    expect(last()).toMatchObject({ action: 'update', oldValues: { amount: 1000, cashAccountId: 'acc-1' }, newValues: { amount: 400, cashAccountId: 'acc-2', reason: 'сгрешена сума' } })
  })

  it('leaves a reversed payment as it is', () => {
    const payment = pay()
    run((tx) => stornoPayment(tx, payment.id, 'тест'))
    expect(() => run((tx) => admin.editPayment(tx, payment.id, { ...payment, amount: 5 }, 'тест'))).toThrow('сторнирано')
  })
})

it('records money without a payer in the cash book and in the audit log', () => {
  const cash = balance('acc-1')!
  run((tx) => admin.registerCash(tx, { cashAccountId: 'acc-1', amount: 2500, date: today(), description: 'дарение' }))
  expect(balance('acc-1')).toBe(cash + 2500)
  expect(last()).toMatchObject({ action: 'payment', entityType: 'transactions', newValues: { amount: 2500 } })
  run((tx) => admin.deleteForever(tx, 'transactions', [last().entityId], 'грешка'))
  expect(balance('acc-1')).toBe(cash)
})

it('clears only old everyday entries, never those about money, users or deletions, and says so', () => {
  const entry = { userId: 'x', userName: 'X', userRole: 'system_admin', entityId: 'x', entityName: 'x', createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' } as const
  state.auditLogs = [
    { ...entry, id: 'login', action: 'login', entityType: 'session' },
    { ...entry, id: 'news', action: 'create', entityType: 'announcements' },
    { ...entry, id: 'new-login', action: 'login', entityType: 'session', createdAt: new Date().toISOString() },
    { ...entry, id: 'payment', action: 'payment', entityType: 'payments' },
    { ...entry, id: 'edit', action: 'update', entityType: 'payments' },
    { ...entry, id: 'deleted', action: 'delete', entityType: 'documents' },
    { ...entry, id: 'replaced', action: 'update', entityType: 'session' },
    { ...entry, id: 'role', action: 'update', entityType: 'users' },
    { ...entry, id: 'cleared', action: 'delete', entityType: 'auditLogs' },
  ]
  run((tx) => admin.clearOldHistory(tx))
  expect(state.auditLogs.map((l) => l.id).slice(0, -1)).toEqual(['new-login', 'payment', 'edit', 'deleted', 'replaced', 'role', 'cleared'])
  expect(last()).toMatchObject({ action: 'delete', entityType: 'auditLogs', oldValues: { count: 2 } })
})

it('finds loose records and repairs them', () => {
  state.ownerships = [...state.ownerships, { ...state.ownerships[0]!, id: 'loose', apartmentId: 'nowhere' }]
  state.assessmentItems = state.assessmentItems.filter((i) => i.id !== state.payments.find((p) => p.status === 'completed' && p.allocations.length)!.allocations[0]!.assessmentItemId)
  expect(admin.findProblems(state).filter((p) => p.fix).length).toBeGreaterThanOrEqual(2)
  run((tx) => admin.repairData(tx))
  expect(admin.findProblems(state).filter((p) => p.fix)).toEqual([])
})
