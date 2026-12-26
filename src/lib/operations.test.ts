import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppState, Distribution } from '../types/entities'
import { applyOperation, emptyState, parseState, type Actor, type Tx } from './tx'
import * as ops from './operations'
import { createSampleData } from './sample-data'
import { apartmentBalance, cashFlow, getLedger, itemDue, newFees, quorum, voteResult } from './selectors'
import { endOfPeriod, splitAmount, sum, today } from './utils'

const manager: Actor = { id: 'manager', name: 'Домоуправител', role: 'property_manager' }
const base = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }

let state: AppState
const service = {
  getState: () => state,
  transact: <T>(operation: (tx: Tx) => T, actor: Actor): T => {
    const result = applyOperation(state, actor, operation)
    state = result.state
    return result.value
  },
}
const run = <T>(operation: (tx: Tx) => T): T => service.transact(operation, manager)
const ledger = () => getLedger(service.getState())
const balance = (id: string) => ledger().balanceByAccount.get(id)

/** One building, two apartments (60% and 40%), cash 500 EUR, bank 1000 EUR, a 30 EUR fee */
function fixture(): AppState {
  const rates = { fixedAmount: 3000, amountPerPerson: 0, amountPerIdealPart: 0, amountPerSqm: 0 }
  const apartment = { ...base, buildingId: 'b', floor: 1, area: 50, type: 'residential', status: 'occupied' } as const
  const owner = { ...base, lastName: 'Тест', email: '', phone: '1', isCompany: false }
  const ownership = { ...base, share: 100, startDate: '2020-01-01', acquisitionType: 'purchase' } as const
  const user = { ...base, buildingIds: ['b'], isActive: true }
  const account = { ...base, buildingId: 'b', isActive: true }
  return {
    ...emptyState(),
    buildings: [{ ...base, id: 'b', name: 'Блок', address: '', city: '', postalCode: '', totalFloors: 2 }],
    apartments: [{ ...apartment, id: 'a1', number: '1', idealParts: 60 }, { ...apartment, id: 'a2', number: '2', idealParts: 40 }],
    owners: [{ ...owner, id: 'o1', firstName: 'Първи' }, { ...owner, id: 'o2', firstName: 'Втори' }],
    ownerships: [{ ...ownership, id: 's1', ownerId: 'o1', apartmentId: 'a1' }, { ...ownership, id: 's2', ownerId: 'o2', apartmentId: 'a2' }],
    users: [
      { ...user, id: 'admin', email: 'admin', name: 'Админ', role: 'system_admin' },
      { ...user, id: 'manager', email: 'm', name: 'Домоуправител', role: 'property_manager' },
      { ...user, id: 'owner1', email: 'o1', name: 'Първи', role: 'owner', ownerId: 'o1', buildingIds: [] },
    ],
    cashAccounts: [
      { ...account, id: 'cash', name: 'Каса', type: 'cash', initialBalance: 50000 },
      { ...account, id: 'bank', name: 'Банка', type: 'bank', initialBalance: 100000 },
    ],
    feeTypes: [{ ...base, id: 'f', code: 'F', name: 'Такса', category: 'monthly', defaultCalculationMethod: 'fixed', isActive: true }],
    feeRules: [{ ...base, ...rates, id: 'r', buildingId: 'b', feeTypeId: 'f', calculationMethod: 'fixed', isActive: true }],
  }
}

const charge = (period = '2026-01') => run((tx) => ops.generateAssessment(tx, { buildingId: 'b', feeTypeId: 'f', period, dueDate: endOfPeriod(period) }))
const pay = (amount: number, extra: Partial<ops.PaymentInput> = {}) =>
  run((tx) => ops.registerPayment(tx, { apartmentId: 'a1', payerName: 'Първи', amount, paymentDate: today(), paymentMethod: 'cash', cashAccountId: 'cash', ...extra }))
const expense = (amount: number) =>
  run((tx) => ops.saveExpense(tx, { buildingId: 'b', cashAccountId: 'cash', amount, vatAmount: 0, date: today(), category: 'other', description: 'Разход' }))

beforeEach(() => { state = fixture() })

describe('required financial scenarios (SRS 9.2)', () => {
  it('1: 500 + 100 income - 50 expense = 550', () => {
    pay(10000)
    const { id } = expense(5000)
    expect(balance('cash')).toBe(60000) // an unpaid expense changes nothing (BR-016)
    run((tx) => ops.payExpense(tx, id))
    expect(balance('cash')).toBe(55000)
  })

  it('2: paying 20 of 30 leaves 10', () => {
    charge()
    pay(2000)
    expect(apartmentBalance(ledger(), 'a1')).toBe(1000)
  })

  it('3: paying 50 for 30 leaves 20 credit, which pays the next charge', () => {
    charge()
    pay(5000)
    expect(ledger().debtByApartment.get('a1')).toBeUndefined()
    expect(ledger().creditByApartment.get('a1')).toBe(2000)
    charge('2026-02')
    expect(ledger().debtByApartment.get('a1')).toBe(1000)
    expect(ledger().creditByApartment.get('a1')).toBeUndefined()
  })

  it('4: a transfer moves money and is not income or expense', () => {
    run((tx) => ops.transfer(tx, { fromId: 'cash', toId: 'bank', amount: 20000 }))
    expect([balance('cash'), balance('bank')]).toEqual([30000, 120000])
    expect(cashFlow(service.getState().transactions)).toEqual({ income: 0, expenses: 0, net: 0 })
  })

  it('5: a storno keeps the original and nets to zero', () => {
    charge()
    const { id } = pay(10000)
    run((tx) => ops.stornoPayment(tx, id, 'Грешна сума'))
    expect(balance('cash')).toBe(50000)
    expect(apartmentBalance(ledger(), 'a1')).toBe(3000)
    expect(service.getState().payments).toHaveLength(1)
    expect(service.getState().transactions.map((t) => t.type)).toEqual(['income', 'income_reversal'])
    expect(() => run((tx) => ops.stornoPayment(tx, id, 'Пак'))).toThrow()
  })
})

describe('charges', () => {
  it('refuses a second charge for the same fee and period, unless the first is cancelled', () => {
    const { id } = charge()
    expect(() => charge()).toThrow('вече е изпратена')
    run((tx) => ops.cancelAssessment(tx, id, 'Грешка'))
    expect(() => charge()).not.toThrow()
  })

  describe('a whole month', () => {
    const waiting = (period = '2026-01') => ops.monthlyFees(service.getState(), 'b', period)
    const month = (total: number, extra: Partial<ops.MonthInput> = {}) =>
      run((tx) => ops.generateMonth(tx, { buildingId: 'b', period: '2026-01', dueDate: '2026-01-31', fees: [{ feeTypeId: 'f', total }, { feeTypeId: 'g', total: 1000 }], ...extra }))
    beforeEach(() => {
      state.feeTypes.push({ ...state.feeTypes[0]!, id: 'g', code: 'G', name: 'Фонд', category: 'repair_fund' }, { ...state.feeTypes[0]!, id: 'x', code: 'X', name: 'Ремонт', category: 'extraordinary' })
      state.feeRules.push({ ...state.feeRules[0]!, id: 'rg', feeTypeId: 'g', calculationMethod: 'ideal_parts', amountPerIdealPart: 10 }, { ...state.feeRules[0]!, id: 'rx', feeTypeId: 'x' })
    })

    it('suggests the regular fees once a month, and not one that was taken back', () => {
      expect(waiting().map((f) => [f.feeType.id, f.total])).toEqual([['f', 6000], ['g', 1000]])
      month(6000)
      expect(waiting()).toEqual([])
      expect(waiting('2026-02')).toHaveLength(2)
      run((tx) => ops.cancelAssessment(tx, service.getState().assessments[0]!.id, 'Грешка'))
      expect(waiting()).toMatchObject([{ feeType: { id: 'f' }, wasCancelled: true }])
    })

    it('charges the confirmed amounts, all or nothing', () => {
      expect(() => month(5999)).toThrow('се промениха')
      expect(() => month(6000, { fees: [{ feeTypeId: 'f', total: 6000 }, { feeTypeId: 'f', total: 6000 }] })).toThrow('вече е изпратена')
      expect(() => month(6000, { fees: [] })).toThrow('поне една')
      expect(service.getState().assessments).toHaveLength(0)
      month(6000)
      expect(ledger().debtByApartment.get('a1')).toBe(3600)
    })

    it('says why a fee cannot be calculated', () => {
      state.feeRules[0] = { ...state.feeRules[0]!, calculationMethod: 'per_person', amountPerPerson: 100 }
      expect(waiting()[0]).toMatchObject({ total: 0, problem: expect.stringContaining('нула') })
    })

    it('charges per person by the entered number, or else by the registered residents', () => {
      state.feeRules[0] = { ...state.feeRules[0]!, calculationMethod: 'per_person', amountPerPerson: 100 }
      const resident = { createdAt: '', updatedAt: '', firstName: 'А', lastName: 'Б', email: '', phone: '', residencyStatus: 'tenant' } as const
      state.residents = [{ ...resident, id: 'r1', apartmentId: 'a1' }, { ...resident, id: 'r2', apartmentId: 'a2' }]
      const amounts = () => waiting()[0]!.items.map((i) => [i.apartment.id, i.amount])
      expect(amounts()).toEqual([['a1', 100], ['a2', 100]])
      state.apartments[0] = { ...state.apartments[0]!, people: 4 }
      expect(amounts()).toEqual([['a1', 400], ['a2', 100]])
      state.apartments[1] = { ...state.apartments[1]!, people: 0 }
      expect(amounts()).toEqual([['a1', 400]])
    })
  })

  it('turns money paid for a cancelled charge into credit', () => {
    const { id } = charge()
    pay(3000)
    run((tx) => ops.cancelAssessment(tx, id, 'Грешка'))
    expect(ledger().creditByApartment.get('a1')).toBe(3000)
  })

  it('splits a total by ideal parts without losing a cent', () => {
    run((tx) => ops.generateAssessment(tx, { buildingId: 'b', feeTypeId: 'f', period: '2026-01', dueDate: '2026-01-31', split: { total: 10001, by: 'ideal_parts' } }))
    expect(service.getState().assessmentItems.map((i) => i.amount)).toEqual([6001, 4000])
    expect(sum(splitAmount(100, [1, 1, 1]), (p) => p)).toBe(100)
  })

  it('splits a total by the number of people', () => {
    state.apartments = [2, 4, 24].map((people, i) => ({ ...state.apartments[0]!, id: `p${i}`, number: `${i}`, people }))
    const { items } = ops.calculateAssessment(state, { buildingId: 'b', feeTypeId: 'f', period: '2026-01', dueDate: '2026-01-31', split: { total: 30000, by: 'per_person' } })
    expect(items.map((i) => i.amount)).toEqual([2000, 4000, 24000])
  })

  it('pays the oldest charge first, or the chosen one', () => {
    charge('2026-01')
    charge('2026-02')
    const [january, february] = service.getState().assessmentItems.filter((i) => i.apartmentId === 'a1')
    pay(1000)
    expect(itemDue(ledger(), january!)).toBe(2000)
    pay(500, { allocations: [{ assessmentItemId: february!.id, amount: 500 }] })
    expect(itemDue(ledger(), february!)).toBe(2500)
    expect(() => pay(500, { allocations: [{ assessmentItemId: february!.id, amount: 600 }] })).toThrow()
  })
})

describe('accounts', () => {
  it('never goes below zero, and a failed operation changes nothing', () => {
    const { id } = expense(60000)
    const before = service.getState()
    expect(() => run((tx) => ops.payExpense(tx, id))).toThrow('Недостатъчна наличност')
    expect(() => run((tx) => ops.transfer(tx, { fromId: 'cash', toId: 'bank', amount: 50001 }))).toThrow()
    expect(service.getState()).toBe(before)
  })

  it('returns the money of a cancelled paid expense', () => {
    const { id } = expense(5000)
    run((tx) => ops.payExpense(tx, id))
    run((tx) => ops.cancelExpense(tx, id, 'Върната стока'))
    expect(balance('cash')).toBe(50000)
  })

  it('books the difference found by a cash count, with a reason', () => {
    expect(() => run((tx) => ops.reconcileAccount(tx, 'cash', 49000, ''))).toThrow()
    run((tx) => ops.reconcileAccount(tx, 'cash', 49000, 'Липса'))
    expect(balance('cash')).toBe(49000)
  })
})

describe('fees', () => {
  const on = (day: string) => vi.setSystemTime(new Date(`${day}T10:00:00Z`))
  beforeEach(() => { vi.useFakeTimers(); on('2026-01-20'); state.feeRules = []; state.feeTypes = [] })
  afterEach(() => { vi.useRealTimers() })
  const input = { name: 'Почистване', category: 'monthly', repeat: 'monthly', calculationMethod: 'fixed', fixedAmount: 3000, amountPerPerson: 0, amountPerIdealPart: 0, amountPerSqm: 0 } as const
  /** @param total what the person saw, or nothing when it is not sent now */
  const save = (extra: Partial<ops.FeeInput> = {}, total?: number, id?: string, dueDate = '2026-01-31') =>
    run((tx) => ops.saveFee(tx, { ...input, ...extra }, id, total === undefined ? undefined : { dueDate, total }))
  const newMonth = () => run((tx) => ops.addAutomaticCharges(tx))
  const sent = () => service.getState().assessments.map((a) => [a.period, a.dueDate])
  const next = () => service.getState().feeRules[0]!.nextPeriod

  it('are sent when they are created and then once every month', () => {
    const fee = save({}, 6000, undefined, '2026-02-10')
    expect(fee).toMatchObject({ code: 'ТАКСА-00001', isActive: true })
    expect(sent()).toEqual([['2026-01', '2026-02-10']])
    expect(ledger().debtByApartment.get('a1')).toBe(3000)
    newMonth()
    expect(ops.hasChargesDue(service.getState())).toBe(false)
    on('2026-03-02')
    expect(ops.hasChargesDue(service.getState())).toBe(true)
    newMonth()
    newMonth()
    // February was missed by everyone, so it is not overdue from the start
    expect(sent()).toEqual([['2026-01', '2026-02-10'], ['2026-02', '2026-03-31'], ['2026-03', '2026-03-31']])
    expect(next()).toBe('2026-04')
  })

  it('are saved only with the amounts the person saw', () => {
    expect(() => save({}, 5999)).toThrow('се промениха')
    expect(() => save({})).toThrow('се промениха')
    expect(service.getState().feeTypes).toHaveLength(0)
    const { id } = save({ repeat: 'manual' })
    expect(() => run((tx) => ops.generateAssessment(tx, { buildingId: 'b', feeTypeId: id, period: '2026-01', dueDate: '2026-01-31' }, 1))).toThrow('се промениха')
    expect(sent()).toEqual([])
  })

  it('need an own name and a price', () => {
    save({}, 6000)
    expect(() => save({ name: 'почистване' }, 6000)).toThrow('Вече има такса')
    expect(() => save({ name: 'Друга', fixedAmount: 0 })).toThrow('сума')
    expect(() => save({ name: 'Друга', calculationMethod: 'split' })).toThrow('нула')
  })

  it('stay with the manager until they are switched to every month', () => {
    const { id } = save({ repeat: 'manual' })
    on('2026-02-02')
    newMonth()
    expect(sent()).toEqual([])
    save({}, 6000, id, '2026-02-28')
    expect(sent()).toEqual([['2026-02', '2026-02-28']])
    expect(service.getState().feeRules).toHaveLength(1)
  })

  it('do not send the months in which they were stopped', () => {
    const { id } = save({}, 6000)
    run((tx) => ops.setFeeActive(tx, id, false))
    on('2026-04-02')
    newMonth()
    save({ fixedAmount: 4000 }, undefined, id)
    expect(ops.isFeeActive(service.getState().feeTypes[0]!, service.getState().feeRules[0])).toBe(false)
    run((tx) => ops.setFeeActive(tx, id, true))
    newMonth()
    expect([sent().length, next()]).toEqual([1, '2026-05'])
    on('2026-05-01')
    newMonth()
    expect(ledger().debtByApartment.get('a1')).toBe(7000)
  })

  it('are not sent twice, or again after someone took them back', () => {
    const { id } = save({ repeat: 'manual' })
    const { id: assessment } = run((tx) => ops.generateAssessment(tx, { buildingId: 'b', feeTypeId: id, period: '2026-01', dueDate: '2026-01-31' }))
    save({}, undefined, id)
    expect([sent().length, next()]).toEqual([1, '2026-02'])
    run((tx) => ops.cancelAssessment(tx, assessment, 'Грешка'))
    save({ fixedAmount: 4000 }, undefined, id)
    newMonth()
    expect([sent().length, next()]).toEqual([1, '2026-02'])
    expect(() => run((tx) => ops.deleteFee(tx, id))).toThrow('Спрете я')
  })

  it('can be sent only once, also when they are edited months later', () => {
    const { id, category } = save({ repeat: 'once' }, 6000)
    expect(category).toBe('extraordinary')
    on('2026-03-02')
    newMonth()
    save({ repeat: 'once', name: 'Ремонт' }, undefined, id)
    expect([sent().length, next()]).toEqual([1, undefined])
  })

  it('never fail: one that cannot be calculated waits for a person', () => {
    state.apartments = state.apartments.map((a) => ({ ...a, idealParts: undefined }))
    save({ calculationMethod: 'ideal_parts', amountPerIdealPart: 100 })
    expect([sent().length, next()]).toEqual([0, '2026-02'])
    expect(ops.monthlyFees(service.getState(), 'b', '2026-01')[0]).toMatchObject({ isAutomatic: true, problem: expect.any(String) })
  })

  it('count dogs with their own price', () => {
    state.apartments = [{ ...state.apartments[0]!, people: 2, dogs: 2 }, { ...state.apartments[1]!, people: 1 }]
    save({ calculationMethod: 'per_person', amountPerPerson: 500, amountPerDog: 300 }, 2100)
    expect(service.getState().assessmentItems.map((i) => i.amount)).toEqual([1600, 500])
    expect(service.getState().assessments[0]!.formula).toMatch(/на живущ \+ .*на куче/)
  })

  it('can share one total every month', () => {
    state.apartments = [{ ...state.apartments[0]!, people: 2 }, { ...state.apartments[1]!, people: 4 }]
    save({ calculationMethod: 'split', split: { total: 30000, by: 'per_person' } }, 30000)
    state.apartments[0]!.people = 4
    on('2026-02-01')
    newMonth()
    expect(service.getState().assessmentItems.map((i) => i.amount)).toEqual([10000, 20000, 15000, 15000])
    expect(service.getState().assessments[1]!.formula).toContain('според броя живущи')
  })

  it('are new for the owner until they look', () => {
    const owner = () => service.getState().users.find((u) => u.id === 'owner1')!
    const fresh = () => newFees(service.getState(), ledger(), owner()).filter((n) => n.item.apartmentId === 'a1')
    save({}, 6000)
    expect(fresh()).toMatchObject([{ item: { amount: 3000 } }])
    on('2026-01-21')
    service.transact((tx) => ops.markFeesSeen(tx), { id: 'owner1', name: 'Първи', role: 'owner' })
    expect(fresh()).toEqual([])
    on('2026-02-01')
    newMonth()
    expect(fresh()).toHaveLength(1)
    pay(6000)
    expect(fresh()).toEqual([])
  })
})

describe('monthly expenses', () => {
  const on = (day: string) => vi.setSystemTime(new Date(`${day}T10:00:00Z`))
  beforeEach(() => { vi.useFakeTimers(); on('2026-01-20') })
  afterEach(() => { vi.useRealTimers() })
  const water = { buildingId: 'b', cashAccountId: 'cash', amount: 2000, vatAmount: 400, date: '2026-01-15', dueDate: '2026-01-31', category: 'utility', description: 'Вода', invoiceNumber: '7' } as const
  const add = (extra = {}) => run((tx) => ops.saveExpense(tx, { ...water, ...extra }, undefined, true))
  const newMonth = () => run((tx) => ops.addMonthlyExpenses(tx))
  const dates = () => service.getState().expenses.map((e) => e.date)

  it('adds the expense once every month, unpaid, also for skipped months', () => {
    add()
    newMonth()
    expect(dates()).toEqual(['2026-01-15'])
    on('2026-03-02')
    expect(ops.hasMonthlyExpensesDue(service.getState())).toBe(true)
    newMonth()
    newMonth()
    expect(ops.hasMonthlyExpensesDue(service.getState())).toBe(false)
    expect(dates()).toEqual(['2026-01-15', '2026-02-01', '2026-03-01'])
    const [, february, march] = service.getState().expenses
    expect(february).toMatchObject({ status: 'pending', totalAmount: 2400, dueDate: '2026-02-28', number: 'РЗ-00002' })
    expect(february!.invoiceNumber).toBeUndefined()
    expect(march).toMatchObject({ dueDate: '2026-03-31', number: 'РЗ-00003' })
    expect(balance('cash')).toBe(50000)
  })

  it('goes over the end of the year', () => {
    on('2026-12-25')
    add({ date: '2026-12-10' })
    on('2027-01-01')
    newMonth()
    expect(dates()).toEqual(['2026-12-10', '2027-01-01'])
  })

  it('repeats an old expense from this month on, and only once', () => {
    on('2026-06-10')
    const { id } = run((tx) => ops.saveExpense(tx, water))
    run((tx) => ops.repeatExpense(tx, id))
    expect(dates()).toEqual(['2026-01-15', '2026-06-01'])
    expect(() => run((tx) => ops.repeatExpense(tx, id))).toThrow('вече се повтаря')
    expect(() => run((tx) => ops.repeatExpense(tx, service.getState().expenses[1]!.id))).toThrow('вече се повтаря')
  })

  it('changes only the following months, and stops', () => {
    add()
    const { id, nextPeriod } = service.getState().recurringExpenses[0]!
    expect(nextPeriod).toBe('2026-02')
    run((tx) => ops.saveRecurring(tx, { buildingId: 'b', cashAccountId: 'bank', amount: 3000, vatAmount: 0, category: 'utility', description: 'Вода' }, id))
    on('2026-02-01')
    newMonth()
    expect(service.getState().expenses.map((e) => [e.totalAmount, e.cashAccountId])).toEqual([[2400, 'cash'], [3000, 'bank']])
    run((tx) => ops.stopRecurring(tx, id))
    on('2026-05-01')
    newMonth()
    expect(dates()).toHaveLength(2)
  })
})

describe('paying several expenses', () => {
  it('pays all of them from their accounts', () => {
    const ids = [expense(5000).id, expense(7000).id]
    run((tx) => ops.payExpenses(tx, ids, 12000))
    expect(balance('cash')).toBe(38000)
    expect(service.getState().expenses.every((e) => e.status === 'paid')).toBe(true)
  })

  it('pays none when the money is short or the list has changed', () => {
    const ids = [expense(30000).id, expense(30000).id]
    const before = service.getState()
    expect(() => run((tx) => ops.payExpenses(tx, ids, 60000))).toThrow('Недостатъчна наличност')
    expect(() => run((tx) => ops.payExpenses(tx, ids, 50000))).toThrow('Междувременно')
    expect(service.getState()).toBe(before)
    run((tx) => ops.payExpense(tx, ids[0]!))
    expect(() => run((tx) => ops.payExpenses(tx, ids, 60000))).toThrow('Междувременно')
  })
})

describe('register', () => {
  const apartment = { buildingId: 'b', number: '3', floor: 1, area: 40, idealParts: 1, type: 'residential', status: 'vacant' } as const

  it('links two owners, keeps former owners, and limits shares to 100%', () => {
    const { id } = run((tx) => ops.saveApartment(tx, apartment, [{ ownerId: 'o1', share: 50 }, { ownerId: 'o2', share: 50 }]))
    run((tx) => ops.saveApartment(tx, apartment, [{ ownerId: 'o2', share: 100 }], id))
    const history = service.getState().ownerships.filter((o) => o.apartmentId === id)
    expect(history.find((o) => o.ownerId === 'o1')?.endDate).toBe(today())
    expect(() => run((tx) => ops.saveApartment(tx, apartment, [{ ownerId: 'o1', share: 60 }, { ownerId: 'o2', share: 60 }], id))).toThrow('100%')
  })

  describe('ideal parts by area', () => {
    const add = (number: string, area: number, idealParts?: number) => run((tx) => ops.saveApartment(tx, { ...apartment, number, area, idealParts }, []))
    const fill = (all: boolean) => run((tx) => ops.fillIdealParts(tx, 'b', all))
    const parts = () => service.getState().apartments.map((a) => a.idealParts)

    it('splits exactly 100% when none are entered', () => {
      state.apartments = []
      for (const [number, area] of [['1', 70], ['2', 70], ['3', 70]] as const) add(number, area)
      fill(false)
      expect(parts()).toEqual([33.3334, 33.3333, 33.3333])
      expect(() => fill(false)).toThrow('вече имат')
    })

    it('keeps what was entered and shares out the rest, unless all are asked for', () => {
      state.apartments[1] = { ...state.apartments[1]!, idealParts: 10 }
      add('3', 100)
      add('4', 50)
      fill(false)
      expect(parts()).toEqual([60, 10, 20, 10])
      fill(true)
      expect(parts()).toEqual([20, 20, 40, 20])
    })

    it('explains when nothing is left', () => {
      add('3', 40)
      expect(() => fill(false)).toThrow('вече правят 100%')
      expect(() => fill(true)).not.toThrow()
    })

    it('stops fees and meetings that need them', () => {
      add('3', 40)
      const split = (by: Distribution) => run((tx) => ops.generateAssessment(tx, { buildingId: 'b', feeTypeId: 'f', period: '2026-01', dueDate: '2026-01-31', split: { total: 9000, by } }))
      expect(() => split('ideal_parts')).toThrow('ап. 3')
      expect(() => split('area')).not.toThrow()
      state.feeRules[0] = { ...state.feeRules[0]!, calculationMethod: 'hybrid', amountPerIdealPart: 100 }
      expect(() => charge('2026-02')).toThrow('ап. 3')
      const meeting = run((tx) => ops.saveMeeting(tx, { buildingId: 'b', title: 'С', meetingType: 'ordinary', scheduledAt: '2026-02-01T18:00', location: 'Ф', quorumRule: { type: 'two_thirds' }, agendaItems: [{ ...ops.emptyAgendaItem(), title: 'Т' }] }))
      expect(() => run((tx) => ops.publishMeeting(tx, meeting.id))).toThrow('ап. 3')
      fill(true)
      run((tx) => ops.publishMeeting(tx, meeting.id))
      run((tx) => ops.setAttendance(tx, meeting.id, 'a1', true))
      add('4', 40)
      expect(() => fill(true)).toThrow('гласува')
    })
  })

  it('refuses a duplicate number and deleting records with history', () => {
    expect(() => run((tx) => ops.saveApartment(tx, { ...apartment, number: '1' }, []))).toThrow('вече има')
    charge()
    expect(() => run((tx) => ops.deleteApartment(tx, 'a1'))).toThrow()
    expect(() => run((tx) => ops.deleteOwner(tx, 'o1'))).toThrow()
    expect(() => run((tx) => ops.deleteBuilding(tx, 'b'))).toThrow()
  })
})

describe('meetings', () => {
  const owner: Actor = { id: 'owner1', name: 'Първи', role: 'owner' }
  const setup = () => {
    const item = { ...ops.emptyAgendaItem(), title: 'Ремонт' }
    const meeting = run((tx) => ops.saveMeeting(tx, {
      buildingId: 'b', title: 'Събрание', meetingType: 'ordinary', scheduledAt: '2026-02-01T18:00', location: 'Фоайе',
      quorumRule: { type: 'two_thirds' }, agendaItems: [item],
    }))
    run((tx) => ops.publishMeeting(tx, meeting.id))
    return { meetingId: meeting.id, itemId: item.id }
  }
  const current = () => service.getState().meetings[0]!

  it('weighs votes by ideal parts and locks them when the meeting ends', () => {
    const { meetingId, itemId } = setup()
    service.transact((tx) => ops.castVote(tx, meetingId, itemId, 'a1', 'for'), owner)
    expect(quorum(current())).toMatchObject({ represented: 60, reached: false })
    run((tx) => ops.setAttendance(tx, meetingId, 'a2', true))
    run((tx) => ops.castVote(tx, meetingId, itemId, 'a2', 'against'))
    expect(quorum(current()).reached).toBe(true)
    expect(voteResult(current(), current().agendaItems[0]!, service.getState().votes)).toMatchObject({ for: 60, against: 40, passed: true })
    run((tx) => ops.startMeeting(tx, meetingId))
    run((tx) => ops.completeMeeting(tx, meetingId, ''))
    expect(current().decisions[0]?.passed).toBe(true)
    expect(() => service.transact((tx) => ops.castVote(tx, meetingId, itemId, 'a1', 'against'), owner)).toThrow('приключило')
  })

  it('accepts nothing without a quorum', () => {
    const { meetingId, itemId } = setup()
    service.transact((tx) => ops.castVote(tx, meetingId, itemId, 'a1', 'for'), owner)
    run((tx) => ops.startMeeting(tx, meetingId))
    run((tx) => ops.completeMeeting(tx, meetingId, ''))
    expect(current().decisions[0]?.passed).toBe(false)
  })

  it('stops people voting for apartments they do not own', () => {
    const { meetingId, itemId } = setup()
    expect(() => service.transact((tx) => ops.castVote(tx, meetingId, itemId, 'a2', 'for'), owner)).toThrow()
    expect(() => service.transact((tx) => ops.castVote(tx, meetingId, itemId, 'a1', 'for'), { ...owner, role: 'resident' })).toThrow()
  })
})

describe('storage and demo data', () => {
  it('restores an export and rejects other files', () => {
    const json = JSON.stringify(state)
    charge()
    state = parseState(JSON.parse(json))
    expect(service.getState().assessments).toHaveLength(0)
    expect(() => parseState({ users: [] })).toThrow()
  })

  it('has consistent demo data', () => {
    const state = createSampleData()
    const demo = getLedger(state)
    for (const building of state.buildings) {
      expect(sum(state.apartments.filter((a) => a.buildingId === building.id), (a) => a.idealParts ?? 0)).toBeCloseTo(100, 1)
    }
    for (const value of demo.balanceByAccount.values()) expect(value).toBeGreaterThanOrEqual(0)
    for (const item of state.assessmentItems) expect(itemDue(demo, item)).toBeGreaterThanOrEqual(0)
    for (const payment of state.payments) expect(sum(payment.allocations, (a) => a.amount)).toBeLessThanOrEqual(payment.amount)
    expect(state.payments.every((p) => p.paymentDate <= today())).toBe(true)
    expect(JSON.stringify(state).length).toBeLessThan(2_000_000)
  })
})

it('suggests the free share of an apartment, or an equal one', () => {
  const suggest = (...shares: number[]) => ops.suggestedShare(shares.map((share) => ({ share })))
  expect([suggest(), suggest(100), suggest(40), suggest(50, 50), suggest(33.33, 33.33, 33.33)]).toEqual([100, 50, 60, 33.33, 25])
  expect(ops.sharesAfter([{ share: 70 }, { share: 30 }], 50).map((x) => x.share)).toEqual([35, 15])
  expect(ops.sharesAfter([{ share: 40 }], 60).map((x) => x.share)).toEqual([40])
})
