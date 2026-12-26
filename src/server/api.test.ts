import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSampleData } from '../lib/sample-data'
import { getLedger } from '../lib/selectors'
import { emptyState } from '../lib/tx'
import { today } from '../lib/utils'
import type { AppState, UserRole } from '../types/entities'
import { handle, type ApiRequest, type Backend, type Changes } from './api'

/** Same behaviour as supabase/schema.sql and the Supabase logins, but in memory. The token is the login id. */
function memoryBackend() {
  let version = 0
  let state = emptyState()
  const files = new Map<string, string>()
  const logins = new Map<string, { email: string; password: string; signUp?: unknown; google?: boolean }>()
  const backend: Backend = {
    load: async () => ({ version, state: structuredClone(state) }),
    commit: async (expected, { upserts, removals, files: added }: Changes) => {
      if (expected !== version) return false
      version++
      const next = structuredClone(state) as unknown as Record<string, { id: string }[]>
      for (const { kind, id } of removals) next[kind] = next[kind]!.filter((r) => r.id !== id)
      for (const { kind, data } of JSON.parse(JSON.stringify(upserts)) as typeof upserts) {
        const row = data as { id: string }
        const index = next[kind]!.findIndex((r) => r.id === row.id)
        if (index < 0) next[kind]!.push(row)
        else next[kind]![index] = row
      }
      state = next as unknown as AppState
      for (const f of added) files.set(f.id, f.content)
      return true
    },
    readFile: async (id) => files.get(id),
    identify: async (token) => {
      const login = logins.get(token)
      if (!login) return undefined
      const google = login.google ?? false, hasPassword = login.password !== ''
      return { id: token, email: login.email, signUp: login.signUp, google, hasPassword, ways: Number(google) + Number(hasPassword) }
    },
    countLogins: async () => logins.size,
    createLogin: async (email, password) => {
      const id = `login-${logins.size + 1}`
      logins.set(id, { email, password })
      return id
    },
    updateLogin: async (id, change) => { Object.assign(logins.get(id)!, change) },
    deleteLogin: async (id) => { logins.delete(id) },
    checkPassword: async (email, password) => [...logins.values()].some((l) => l.email === email && l.password === password),
  }
  return { backend, logins, state: () => state }
}

type Reply = { state: AppState; value: unknown; userId: string; version: number }
let db: ReturnType<typeof memoryBackend>
const token = {} as Record<UserRole, string>
const ask = (as: string, body: ApiRequest) => handle(db.backend, as, JSON.parse(JSON.stringify(body))) as Promise<Reply>
const call = (as: string, name: string, ...args: unknown[]) => ask(as, { action: 'call', name, args } as ApiRequest)
const view = async (as: string) => (await ask(as, { action: 'load' })).state

async function addUser(role: UserRole, link: { ownerId?: string; residentId?: string } = {}, email = `${role}@example.bg`) {
  await ask(token.system_admin, { action: 'createUser', data: { name: role, email, role, ...link }, password: 'temporary1' })
  const login = [...db.logins].find(([, l]) => l.email === email)![0]
  await ask(login, { action: 'changePassword', current: 'temporary1', password: 'personal-1' })
  return login
}

beforeEach(async () => {
  db = memoryBackend()
  token.system_admin = await db.backend.createLogin('boss@example.bg', 'secret-1')
  await ask(token.system_admin, { action: 'load' })
  await ask(token.system_admin, { action: 'replaceData', state: createSampleData() })
  token.property_manager = await addUser('property_manager')
  token.cashier = await addUser('cashier')
  token.auditor = await addUser('auditor')
  token.owner = await addUser('owner', { ownerId: 'own-1' })
  token.resident = await addUser('resident', { residentId: 'res-11' })
})

const payment = { apartmentId: 'apt-2', payerName: 'Тест', amount: 1000, paymentDate: today(), paymentMethod: 'cash', cashAccountId: 'acc-1' }

describe('who gets in', () => {
  it('makes the only login the administrator, and nobody after that', async () => {
    expect((await view(token.system_admin)).users[0]).toMatchObject({ email: 'boss@example.bg', role: 'system_admin' })
    const stranger = await db.backend.createLogin('stranger@example.bg', 'x')
    expect(await ask(stranger, { action: 'load' })).toEqual({ version: expect.any(Number), newcomer: { email: 'stranger@example.bg', name: '' } })
    await expect(ask(stranger, { action: 'exportData' })).rejects.toMatchObject({ status: 403 })
    await expect(view('nobody')).rejects.toMatchObject({ status: 401 })
  })

  it('does not choose an administrator when there are several logins', async () => {
    db = memoryBackend()
    const first = await db.backend.createLogin('a@example.bg', 'x')
    await db.backend.createLogin('b@example.bg', 'x')
    await expect(view(first)).rejects.toMatchObject({ status: 403 })
  })

  it('puts whoever signs up on a list, and shows them nothing before the approval', async () => {
    const signUp = (id: string, details: unknown) => { db.logins.set(id, { email: `${id}@example.bg`, password: 'x', signUp: details }); return id }
    const maria = signUp('maria', { name: 'Мария', role: 'owner', apartment: 'А-12', isActive: true, ownerId: 'own-2' })
    const closed = await ask(maria, { action: 'load', signedIn: true })
    expect(closed.state.users).toHaveLength(1)
    expect(closed.state.apartments).toHaveLength(0)
    expect(closed.state.users[0]).not.toHaveProperty('ownerId')
    await view(maria)
    const id = closed.userId
    expect((await view(token.system_admin)).users.filter((u) => u.request)).toHaveLength(1)
    expect((await view(token.property_manager)).users.some((u) => u.request)).toBe(false)

    const data = { name: 'Мария', email: 'other@example.bg', role: 'owner' as const, ownerId: 'own-2' }
    await expect(call(maria, 'saveProfile', { name: 'Х' })).rejects.toMatchObject({ status: 403 })
    for (const who of [maria, token.owner, token.property_manager]) {
      await expect(ask(who, { action: 'approveUser', id, data })).rejects.toMatchObject({ status: 403 })
      await expect(ask(who, { action: 'rejectUser', id })).rejects.toMatchObject({ status: 403 })
    }
    await expect(call(token.system_admin, 'setUserActive', id, true)).rejects.toThrow('Първо одобрете')

    await ask(token.system_admin, { action: 'approveUser', id, data })
    const open = await view(maria)
    expect(open.apartments.length).toBeGreaterThan(0)
    expect(open.users[0]).toMatchObject({ email: 'maria@example.bg', isActive: true, ownerId: 'own-2' })
    expect(open.users[0]!.request).toBeUndefined()
    await expect(ask(token.system_admin, { action: 'rejectUser', id })).rejects.toMatchObject({ status: 400 })

    const stranger = signUp('stranger', { name: 'Някой', role: 'resident', apartment: '1' })
    await ask(token.system_admin, { action: 'rejectUser', id: (await ask(stranger, { action: 'load' })).userId })
    await expect(view(stranger)).rejects.toMatchObject({ status: 401 })
    expect(db.state().users.some((u) => u.name === 'Някой')).toBe(false)

    const cheat = signUp('cheat', { name: 'Хитрец', role: 'system_admin', apartment: '1' })
    expect(await ask(cheat, { action: 'load' })).not.toHaveProperty('state')
    await expect(call(cheat, 'saveProfile', { name: 'Х' })).rejects.toMatchObject({ status: 403 })
  })

  it('makes the person an owner with the approval, and the others make room', async () => {
    const own = (id: string) => db.state().ownerships.filter((o) => o.apartmentId === id && !o.endDate)
    const apartment = db.state().apartments.find((a) => own(a.id).length === 1 && own(a.id)[0]!.share === 100)!
    const old = own(apartment.id)[0]!
    const join = async (login: string, name: string, share: number) => {
      db.logins.set(login, { email: `${login}@example.bg`, password: 'x', signUp: { name, role: 'owner', apartment: apartment.number } })
      const { userId } = await ask(login, { action: 'load' })
      return () => ask(token.system_admin, { action: 'approveUser', id: userId, data: { name, email: `${login}@example.bg`, role: 'owner' }, newOwner: { apartmentId: apartment.id, share } })
    }
    await (await join('danail', 'Данаил Вълчев', 50))()
    expect(own(apartment.id).map((o) => o.share)).toEqual([50, 50])
    expect(own(apartment.id)[0]!.ownerId).toBe(old.ownerId)
    expect((await view('danail')).apartments.map((a) => a.id)).toEqual([apartment.id])
    expect(db.state().owners.at(-1)).toMatchObject({ firstName: 'Данаил', lastName: 'Вълчев', email: 'danail@example.bg' })
    expect(db.state().auditLogs.find((l) => l.entityId === apartment.id && String(l.newValues?.owners).includes('Данаил Вълчев 50%'))).toBeTruthy()

    await (await join('third', 'Трети Човек', 33.33))()
    expect(own(apartment.id).map((o) => o.share).sort()).toEqual([33.33, 33.33, 33.34])

    // Nothing is left behind when it does not work out
    const owners = db.state().owners.length
    await expect((await join('all', 'Взема Всичко', 100))()).rejects.toThrow('трябва да остане дял')
    await expect((await join('single', 'Само', 10))()).rejects.toThrow('име и фамилия')
    expect(db.state().owners).toHaveLength(owners)
    expect(db.state().users.filter((u) => u.request)).toHaveLength(2)
  })

  describe('with Google', () => {
    const google = (id: string, login = {}) => { db.logins.set(id, { email: `${id}@example.bg`, password: '', google: true, signUp: { name: 'Иван Google', picture: 'x' }, ...login }); return id }
    const details = { name: 'Иван', role: 'owner' as const, apartment: '5' }

    it('asks a new person who they are, and then waits for the approval like everyone else', async () => {
      const ivan = google('ivan')
      expect(await ask(ivan, { action: 'load', signedIn: true })).toEqual({ version: expect.any(Number), newcomer: { email: 'ivan@example.bg', name: 'Иван Google' } })
      expect(db.state().users.some((u) => u.authId === ivan)).toBe(false)
      const { state, userId } = await ask(ivan, { action: 'requestAccess', data: { ...details, isActive: true, emailConfirmed: false } as typeof details })
      expect(state.users[0]).toMatchObject({ isActive: false, request: { role: 'owner', apartment: '5', emailConfirmed: true } })
      expect(state.apartments).toHaveLength(0)
      await ask(ivan, { action: 'requestAccess', data: details })
      expect(db.state().users.filter((u) => u.request)).toHaveLength(1)
      await expect(ask(ivan, { action: 'exportData' })).rejects.toMatchObject({ status: 403 })
      await ask(token.system_admin, { action: 'approveUser', id: userId, data: { name: 'Иван', email: 'ivan@example.bg', role: 'owner', ownerId: 'own-2' } })
      expect((await view(ivan)).apartments.length).toBeGreaterThan(0)
    })

    it('marks an email that nobody confirmed', async () => {
      db.logins.set('petar', { email: 'petar@example.bg', password: 'x', signUp: { ...details, emailConfirmed: true } })
      expect((await view('petar')).users[0]!.request!.emailConfirmed).toBe(false)
    })

    it('does not leave a way in for whoever registered the same email first', async () => {
      // With a request, and with a login that never opened the site
      for (const signUp of [details, undefined]) {
        db.logins.set('joined', { email: 'victim@example.bg', password: 'of-the-attacker', signUp })
        await ask('joined', { action: 'load' })
        db.logins.get('joined')!.google = true
        await expect(view('joined')).rejects.toMatchObject({ status: 403 })
        expect(db.logins.has('joined')).toBe(false)
        expect(db.state().users.some((u) => u.email === 'victim@example.bg')).toBe(false)
      }
    })

    it('opens the existing account, and replaces a temporary password without asking for it', async () => {
      db.logins.get(token.owner)!.google = true
      expect((await view(token.owner)).apartments.length).toBeGreaterThan(0)
      await expect(ask(token.owner, { action: 'changePassword', password: 'new-pass-1' })).rejects.toMatchObject({ status: 400 })
      const id = db.state().users.find((u) => u.authId === token.owner)!.id
      await ask(token.system_admin, { action: 'resetPassword', id, password: 'temporary2' })
      expect((await view(token.owner)).apartments).toHaveLength(0)
      await expect(ask(token.owner, { action: 'changePassword', password: 'temporary2' })).rejects.toMatchObject({ status: 400 })
      await ask(token.owner, { action: 'changePassword', password: 'new-pass-1' })
      expect((await view(token.owner)).apartments.length).toBeGreaterThan(0)
    })
  })

  it('keeps the data closed until the temporary password is changed', async () => {
    await ask(token.system_admin, { action: 'resetPassword', id: db.state().users.find((u) => u.role === 'cashier')!.id, password: 'temporary2' })
    expect((await view(token.cashier)).payments).toHaveLength(0)
    await expect(call(token.cashier, 'registerPayment', payment)).rejects.toMatchObject({ status: 403 })
    await expect(ask(token.cashier, { action: 'changePassword', current: 'wrong', password: 'personal-2' })).rejects.toThrow('грешна')
    await ask(token.cashier, { action: 'changePassword', current: 'temporary2', password: 'personal-2' })
    expect((await view(token.cashier)).payments.length).toBeGreaterThan(0)
  })

  it('locks out a deactivated user at once', async () => {
    await call(token.system_admin, 'setUserActive', db.state().users.find((u) => u.role === 'cashier')!.id, false)
    await expect(view(token.cashier)).rejects.toMatchObject({ status: 403 })
  })
})

describe('what each person receives', () => {
  it('gives an owner only their own debts and payments', async () => {
    const state = await view(token.owner)
    const own = new Set(state.apartments.map((a) => a.id))
    expect(own).toEqual(new Set(db.state().ownerships.filter((o) => o.ownerId === 'own-1').map((o) => o.apartmentId)))
    expect(state.payments.length).toBeGreaterThan(0)
    for (const row of [...state.payments, ...state.assessmentItems, ...state.votes]) expect(own).toContain(row.apartmentId)
    expect(state.owners.map((o) => o.id)).toEqual(['own-1'])
    expect(state.users).toHaveLength(1)
    expect(state.auditLogs).toHaveLength(0)
  })

  it('never sends anyone else\'s name, phone or payment to an owner or a tenant', async () => {
    const other = db.state().owners.find((o) => o.id === 'own-2')!
    for (const who of [token.owner, token.resident]) {
      const text = JSON.stringify(await view(who))
      for (const secret of [other.lastName, other.phone, other.email]) expect(text).not.toContain(secret)
      for (const p of db.state().payments.filter((x) => x.apartmentId === 'apt-2')) expect(text).not.toContain(p.number)
    }
  })

  it('gives a tenant no debts or payments, not even of their own apartment', async () => {
    const state = await view(token.resident)
    expect(state.apartments).toHaveLength(1)
    for (const key of ['payments', 'assessments', 'assessmentItems', 'owners', 'ownerships', 'votes', 'suppliers', 'auditLogs'] as const) expect(state[key]).toHaveLength(0)
  })

  it('shows residents totals that match the real books', async () => {
    const real = getLedger(db.state())
    for (const who of [token.owner, token.resident]) {
      const seen = getLedger(await view(who))
      expect(seen.balanceByAccount).toEqual(real.balanceByAccount)
      expect(seen.raisedByFund).toEqual(real.raisedByFund)
    }
  })

  it('checks access again when a file is downloaded', async () => {
    const read = (as: string, id: string) => ask(as, { action: 'readDocument', id })
    expect((await read(token.resident, 'doc-1')).value).toContain('data:text/plain')
    await expect(read(token.resident, 'doc-2')).rejects.toMatchObject({ status: 404 })
    expect(JSON.stringify(await view(token.system_admin))).not.toContain('data:text')
  })
})

describe('what each person can change', () => {
  it('refuses operations outside the role', async () => {
    for (const who of [token.owner, token.resident, token.auditor]) await expect(call(who, 'registerPayment', payment)).rejects.toMatchObject({ status: 403 })
    await expect(call(token.cashier, 'deleteOwner', 'own-1')).rejects.toMatchObject({ status: 403 })
    for (const who of [token.owner, token.property_manager]) {
      await expect(ask(who, { action: 'createUser', data: { name: 'x', email: 'x@example.bg', role: 'system_admin' }, password: 'temporary1' })).rejects.toMatchObject({ status: 403 })
      await expect(ask(who, { action: 'exportData' })).rejects.toMatchObject({ status: 403 })
      await expect(ask(who, { action: 'replaceData', state: emptyState() })).rejects.toMatchObject({ status: 403 })
    }
    expect(db.logins.size).toBe(6)
  })

  it('refuses votes and complaints for other apartments', async () => {
    await expect(call(token.owner, 'castVote', 'mtg-2', 'agi-5', 'apt-2', 'for')).rejects.toThrow('собствените')
    await expect(call(token.resident, 'castVote', 'mtg-2', 'agi-5', 'apt-11', 'for')).rejects.toMatchObject({ status: 403 })
    const complaint = { buildingId: 'bld-1', title: 'x', description: 'x', category: 'other', priority: 'low' }
    await expect(call(token.resident, 'createComplaint', { ...complaint, apartmentId: 'apt-2' })).rejects.toMatchObject({ status: 403 })
    await call(token.resident, 'createComplaint', { ...complaint, apartmentId: 'apt-11', status: 'resolved', reporterName: 'Друг' })
    expect(db.state().complaints.at(-1)).toMatchObject({ status: 'open', reporterName: 'resident' })
  })

  it('ignores fields a browser should not send and rejects bad values', async () => {
    const expense = { buildingId: 'bld-1', cashAccountId: 'acc-1', amount: 100, vatAmount: 0, date: today(), category: 'other', description: 'x' }
    await call(token.cashier, 'saveExpense', { ...expense, status: 'paid', totalAmount: 1 })
    expect(db.state().expenses.at(-1)).toMatchObject({ status: 'pending', totalAmount: 100 })
    for (const amount of [-5, 1.5, '10', null]) await expect(call(token.cashier, 'registerPayment', { ...payment, amount })).rejects.toMatchObject({ status: 400 })
    await expect(call(token.cashier, 'saveExpense', { ...expense, supplierId: 'missing' })).rejects.toMatchObject({ status: 400 })
    await expect(call(token.cashier, 'constructor')).rejects.toMatchObject({ status: 400 })
  })

  it('clears a field that was emptied', async () => {
    const { id, createdAt, updatedAt, ...owner } = db.state().owners[0]!
    await call(token.property_manager, 'saveOwner', { ...owner, address: undefined }, [], 'own-12')
    expect(db.state().owners.find((o) => o.id === 'own-12')!.address).toBeUndefined()
    expect([id, createdAt, updatedAt]).toHaveLength(3)
  })

  it('saves an apartment without ideal parts and calculates them for editors only', async () => {
    const { id, createdAt: _c, updatedAt: _u, idealParts: _i, ...apartment } = db.state().apartments[0]!
    await call(token.property_manager, 'saveApartment', apartment, [], id)
    expect(db.state().apartments.find((a) => a.id === id)!.idealParts).toBeUndefined()
    await expect(call(token.owner, 'fillIdealParts', 'bld-1', true)).rejects.toThrow()
    await call(token.property_manager, 'fillIdealParts', 'bld-1', true)
    expect(db.state().apartments.reduce((total, a) => total + a.idealParts!, 0)).toBeCloseTo(100, 6)
  })

  it('saves how many people live in an apartment, and clears it again', async () => {
    const { id, createdAt: _c, updatedAt: _u, ...apartment } = db.state().apartments[0]!
    const people = () => db.state().apartments.find((a) => a.id === id)!.people
    await call(token.property_manager, 'saveApartment', { ...apartment, people: 3 }, [], id)
    expect(people()).toBe(3)
    await expect(call(token.property_manager, 'saveApartment', { ...apartment, people: 1.5 }, [], id)).rejects.toThrow()
    await call(token.property_manager, 'saveApartment', apartment, [], id)
    expect(people()).toBeUndefined()
  })

  it('allows one building with any number of apartments', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...building } = db.state().buildings[0]!
    await expect(call(token.system_admin, 'saveBuilding', { ...building, managerId: undefined })).rejects.toThrow('вече')
    for (let n = 100; n < 103; n++) {
      await call(token.system_admin, 'saveApartment', { buildingId: 'bld-1', number: String(n), floor: 1, area: 50, idealParts: 1, type: 'residential', status: 'vacant' }, [])
    }
    expect(db.state().apartments).toHaveLength(35)
  })
})

describe('several people at once', () => {
  it('keeps every payment, with different numbers, and counts the money once', async () => {
    const before = getLedger(db.state()).balanceByAccount.get('acc-1')!
    const count = db.state().payments.length
    await Promise.all([token.cashier, token.property_manager, token.system_admin].map((who) => call(who, 'registerPayment', payment)))
    const payments = db.state().payments
    expect(payments).toHaveLength(count + 3)
    expect(new Set(payments.map((p) => p.number)).size).toBe(count + 3)
    expect(getLedger(db.state()).balanceByAccount.get('acc-1')).toBe(before + 3000)
  })
})

describe('automatic fees', () => {
  afterEach(() => { vi.useRealTimers() })

  it('are switched on by a manager and then charged once, whoever comes first', async () => {
    const { id, createdAt: _c, updatedAt: _u, buildingId: _b, isActive: _a, feeTypeId, ...price } = db.state().feeRules[0]!
    const fee = { ...price, name: 'Поддръжка', category: 'monthly', repeat: 'monthly' }
    const own = (period?: string) => db.state().assessments.filter((a) => a.feeTypeId === feeTypeId && (!period || a.period === period))
    for (const who of [token.cashier, token.owner]) await expect(call(who, 'saveFee', fee, feeTypeId)).rejects.toMatchObject({ status: 403 })
    // Whether something is sent now depends on the sample data, and the server accepts only the right answer
    const sending = own(new Date().toISOString().slice(0, 7)).length ? undefined : { dueDate: '2031-01-31', total: 50000 }
    await call(token.property_manager, 'saveFee', fee, feeTypeId, sending)
    expect(db.state().feeRules.filter((r) => r.feeTypeId === feeTypeId)).toMatchObject([{ id }])
    const count = own().length
    const [year, month] = db.state().feeRules[0]!.nextPeriod!.split('-').map(Number)
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(Date.UTC(year!, month! - 1, 2)) })
    await Promise.all([token.owner, token.cashier, token.auditor].map((who) => view(who)))
    expect(own()).toHaveLength(count + 1)
    expect(own(db.state().assessments.at(-1)!.period)).toHaveLength(1)
    expect(db.state().auditLogs.filter((l) => l.userId === 'system' && l.entityType === 'assessments')).toHaveLength(1)
  })

  it('are marked as seen by the owner alone, for the owner alone', async () => {
    await expect(call(token.cashier, 'markFeesSeen')).rejects.toMatchObject({ status: 403 })
    await expect(call(token.resident, 'markFeesSeen')).rejects.toMatchObject({ status: 403 })
    await call(token.owner, 'markFeesSeen')
    expect(db.state().users.filter((u) => u.feesSeenAt).map((u) => u.role)).toEqual(['owner'])
  })
})

describe('monthly expenses', () => {
  afterEach(() => { vi.useRealTimers() })

  it('are added by whoever opens the app first, once, and named after the system', async () => {
    const { recurringExpenses, expenses } = db.state()
    const count = expenses.length, monthly = recurringExpenses.length
    expect(monthly).toBeGreaterThan(0)
    const [year, month] = recurringExpenses[0]!.nextPeriod.split('-').map(Number)
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(Date.UTC(year!, month! - 1, 2)) })
    const seen = await Promise.all([token.owner, token.cashier, token.auditor].map((who) => view(who)))
    expect(db.state().expenses).toHaveLength(count + monthly)
    for (const state of seen) expect(state.expenses).toHaveLength(count + monthly)
    expect(db.state().auditLogs.filter((l) => l.userId === 'system' && l.entityType === 'expenses')).toHaveLength(monthly)
    expect(seen[0]!.recurringExpenses).toHaveLength(0)
    expect(seen[1]!.recurringExpenses).toHaveLength(monthly)
  })

  it('are managed and paid only by people who work with expenses', async () => {
    const id = db.state().recurringExpenses[0]!.id
    for (const who of [token.owner, token.auditor]) {
      await expect(call(who, 'stopRecurring', id)).rejects.toMatchObject({ status: 403 })
      await expect(call(who, 'payExpenses', ['exp-1'], 1)).rejects.toMatchObject({ status: 403 })
    }
    await call(token.cashier, 'stopRecurring', id)
    expect(db.state().recurringExpenses.some((r) => r.id === id)).toBe(false)
  })

  it('may be missing from an older backup', async () => {
    const { recurringExpenses: _, ...old } = createSampleData()
    await ask(token.system_admin, { action: 'replaceData', state: { ...old, entrances: [{ id: 'ent-1' }] } })
    expect(db.state().recurringExpenses).toEqual([])
    expect(db.state().expenses.length).toBeGreaterThan(0)
  })
})

describe('accounts and backups', () => {
  it('leaves no login behind when the user cannot be saved', async () => {
    const add = (data: object) => ask(token.system_admin, { action: 'createUser', data, password: 'temporary1' } as ApiRequest)
    await expect(add({ name: 'x', email: 'cashier@example.bg', role: 'cashier' })).rejects.toThrow('Вече има')
    await expect(add({ name: 'x', email: 'new@example.bg', role: 'owner' })).rejects.toThrow('собственик')
    expect(db.logins.size).toBe(6)
  })

  it('restores a backup without touching the accounts or the history', async () => {
    const backup = (await ask(token.system_admin, { action: 'exportData' })).value
    const users = db.state().users.length
    await ask(token.system_admin, { action: 'replaceData', state: emptyState() })
    expect(db.state().payments).toHaveLength(0)
    expect(db.state().auditLogs.length).toBeGreaterThan(5)
    await ask(token.system_admin, { action: 'replaceData', state: backup })
    expect(db.state().payments.length).toBeGreaterThan(0)
    expect(db.state().users).toHaveLength(users)
    expect((await view(token.owner)).apartments.length).toBeGreaterThan(0)
  })
})

describe('the admin panel', () => {
  const requests: [string, ...unknown[]][] = [
    ['deleteForever', 'suppliers', ['sup-1'], 'тест'],
    ['editPayment', 'pay-1', { payerName: 'Друг', amount: 100, paymentDate: today(), paymentMethod: 'cash', cashAccountId: 'acc-1' }, 'тест'],
    ['registerCash', { cashAccountId: 'acc-1', amount: 100, date: today(), description: 'тест' }],
    ['clearOldHistory'], ['repairData'],
  ]

  it('works only for the administrator', async () => {
    for (const role of ['property_manager', 'cashier', 'auditor', 'owner', 'resident'] as const) {
      for (const [name, ...args] of requests) await expect(call(token[role], name, ...args)).rejects.toMatchObject({ status: 403 })
    }
  })

  it('needs a reason, cannot touch users or the audit log, and shows the auditor what was deleted', async () => {
    const { id, number } = db.state().payments.find((p) => p.status === 'completed')!
    await expect(call(token.system_admin, 'deleteForever', 'payments', [id], ' ')).rejects.toMatchObject({ status: 400 })
    for (const kind of ['users', 'auditLogs', 'buildings']) await expect(call(token.system_admin, 'deleteForever', kind, ['x'], 'тест')).rejects.toMatchObject({ status: 400 })
    await call(token.system_admin, 'deleteForever', 'payments', [id], 'двойно')
    expect(db.state().payments.some((p) => p.id === id)).toBe(false)
    expect((await view(token.auditor)).auditLogs.find((l) => l.entityId === id && l.action === 'delete')).toMatchObject({ oldValues: { number }, newValues: { reason: 'двойно' } })
  })
})

describe('emails', () => {
  const announcement = { buildingId: 'b-1', title: 'Ново', content: 'Текст', type: 'info', targetRoles: [], isPinned: false }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

  it('are sent after a change is saved, and a failure does not undo it', async () => {
    const sent: string[] = []
    db.backend.sendMails = async (mails) => { sent.push(...mails.map((m) => m.to)) }
    announcement.buildingId = db.state().buildings[0]!.id
    await call(token.property_manager, 'saveAnnouncement', announcement)
    await settle()
    expect(sent).toContain('owner@example.bg')
    expect(sent).not.toContain('property_manager@example.bg')

    sent.length = 0
    await call(token.owner, 'setEmails', false)
    await call(token.property_manager, 'saveAnnouncement', announcement)
    await ask(token.system_admin, { action: 'replaceData', state: createSampleData() })
    await settle()
    expect(sent.length).toBeGreaterThan(0)
    expect(sent).not.toContain('owner@example.bg')

    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    db.backend.sendMails = async () => { throw new Error('down') }
    const count = db.state().announcements.length
    await call(token.property_manager, 'saveAnnouncement', { ...announcement, buildingId: db.state().buildings[0]!.id })
    await settle()
    expect(db.state().announcements).toHaveLength(count + 1)
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })

  it('are not sent when a backup is restored', async () => {
    const send = vi.fn(async () => {})
    db.backend.sendMails = send
    await ask(token.system_admin, { action: 'replaceData', state: emptyState() })
    await ask(token.system_admin, { action: 'replaceData', state: createSampleData() })
    await settle()
    expect(send).not.toHaveBeenCalled()
  })

  it('can be tested only by the administrator, and only when they are set up', async () => {
    await expect(ask(token.system_admin, { action: 'testEmail' })).rejects.toMatchObject({ status: 400 })
    const send = vi.fn(async () => {})
    db.backend.sendMails = send
    await expect(ask(token.property_manager, { action: 'testEmail' })).rejects.toMatchObject({ status: 403 })
    await ask(token.system_admin, { action: 'testEmail' })
    expect(send).toHaveBeenCalledWith([expect.objectContaining({ to: 'boss@example.bg' })])
  })
})
