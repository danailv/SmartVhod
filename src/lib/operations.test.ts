import { beforeEach, describe, expect, it } from 'vitest'
import type { AppState } from '../types/entities'
import { DataService, emptyState, type Actor, type Tx } from './data-service'
import * as ops from './operations'
import { createSampleData } from './sample-data'
import { apartmentBalance, cashFlow, getLedger, itemDue, quorum, userBuildings, voteResult } from './selectors'
import { endOfPeriod, splitAmount, sum, today } from './utils'

const manager: Actor = { id: 'manager', name: 'Домоуправител', role: 'property_manager' }
const base = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }

let service: DataService
const run = <T>(operation: (tx: Tx) => T): T => service.transact(operation, manager)
const ledger = () => getLedger(service.getState())
const balance = (id: string) => ledger().balanceByAccount.get(id)

/** One building, two apartments (60% and 40%), cash 500 EUR, bank 1000 EUR, a 30 EUR fee */
function fixture(): AppState {
  const rates = { fixedAmount: 3000, amountPerPerson: 0, amountPerIdealPart: 0, amountPerSqm: 0 }
  const apartment = { ...base, buildingId: 'b', entranceId: 'e', floor: 1, area: 50, roomCount: 2, type: 'residential', status: 'occupied' } as const
  const owner = { ...base, lastName: 'Тест', email: '', phone: '1', isCompany: false }
  const ownership = { ...base, share: 100, startDate: '2020-01-01', acquisitionType: 'purchase' } as const
  const user = { ...base, buildingIds: ['b'], isActive: true }
  const account = { ...base, buildingId: 'b', isActive: true }
  return {
    ...emptyState(),
    buildings: [{ ...base, id: 'b', name: 'Блок', address: '', city: '', postalCode: '', totalFloors: 2 }],
    entrances: [{ ...base, id: 'e', buildingId: 'b', name: 'А' }],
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

beforeEach(() => { service = new DataService(undefined, fixture()) })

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
    expect(() => charge()).toThrow('вече е начислена')
    run((tx) => ops.cancelAssessment(tx, id, 'Грешка'))
    expect(() => charge()).not.toThrow()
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

describe('register', () => {
  const apartment = { buildingId: 'b', entranceId: 'e', number: '3', floor: 1, area: 40, idealParts: 1, roomCount: 1, type: 'residential', status: 'vacant' } as const

  it('links two owners, keeps former owners, and limits shares to 100%', () => {
    const { id } = run((tx) => ops.saveApartment(tx, apartment, [{ ownerId: 'o1', share: 50 }, { ownerId: 'o2', share: 50 }]))
    run((tx) => ops.saveApartment(tx, apartment, [{ ownerId: 'o2', share: 100 }], id))
    const history = service.getState().ownerships.filter((o) => o.apartmentId === id)
    expect(history.find((o) => o.ownerId === 'o1')?.endDate).toBe(today())
    expect(() => run((tx) => ops.saveApartment(tx, apartment, [{ ownerId: 'o1', share: 60 }, { ownerId: 'o2', share: 60 }], id))).toThrow('100%')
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
    const json = service.exportJson()
    charge()
    service.importJson(json)
    expect(service.getState().assessments).toHaveLength(0)
    expect(() => service.importJson('{"users":[]}')).toThrow()
  })

  it('has consistent demo data', () => {
    const state = createSampleData()
    const demo = getLedger(state)
    for (const building of state.buildings) {
      expect(sum(state.apartments.filter((a) => a.buildingId === building.id), (a) => a.idealParts)).toBeCloseTo(100, 1)
    }
    for (const value of demo.balanceByAccount.values()) expect(value).toBeGreaterThanOrEqual(0)
    for (const item of state.assessmentItems) expect(itemDue(demo, item)).toBeGreaterThanOrEqual(0)
    for (const payment of state.payments) expect(sum(payment.allocations, (a) => a.amount)).toBeLessThanOrEqual(payment.amount)
    expect(state.payments.every((p) => p.paymentDate <= today())).toBe(true)
    expect(JSON.stringify(state).length).toBeLessThan(2_000_000)
  })

  it('limits people to their own buildings', () => {
    const state = createSampleData()
    const names = (id: string) => userBuildings(state, state.users.find((u) => u.id === id)!).map((b) => b.id)
    expect(names('usr-cashier')).toEqual(['bld-1'])
    expect(names('usr-resident')).toEqual(['bld-1'])
    expect(names('usr-admin')).toEqual(['bld-1', 'bld-2'])
  })
})
