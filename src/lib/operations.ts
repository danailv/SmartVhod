import type {
  AgendaItem, Apartment, AppState, Assessment, AssessmentItem, Attendance, CalculationMethod, CashAccount, ComplaintStatus,
  Distribution, Expense, FeeCategory, FeeRates, FeeRule, FeeType, Meeting, NewRow, Ownership, Payment, PaymentAllocation, RecurringExpense, Split, User, VoteChoice,
} from '../types/entities'
import type { Tx } from './tx'
import { currentOwnerships, getLedger, itemDue, ownerApartments, ownerName, peopleCount, quorum, voteResult } from './selectors'
import { byNumber, currentPeriod, endOfPeriod, formatCurrency, formatPercent, formatPeriod, generateId, nextPeriod, splitAmount, sum, today } from './utils'

/**
 * Every change to the data goes through one of these functions. They run on the server (src/server/api.ts).
 * They throw an Error with a message for the user when a rule is broken.
 */

// The draft state keeps changing during an operation, so a cached ledger would be stale.
const ledgerOf = (tx: Tx) => getLedger({ ...tx.state })

export function changes(before: object, after: object) {
  const oldValues: Record<string, unknown> = {}
  const newValues: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(after)) {
    const previous = (before as Record<string, unknown>)[key]
    if (key === 'updatedAt' || JSON.stringify(previous) === JSON.stringify(value)) continue
    oldValues[key] = previous ?? null
    newValues[key] = value ?? null
  }
  return { oldValues, newValues }
}

function nextNumber(used: string[], prefix: string): string {
  const last = used.reduce((max, number) => Math.max(max, Number(number.replace(/\D/g, '')) || 0), 0)
  return `${prefix}-${String(last + 1).padStart(5, '0')}`
}

/** A deleted record keeps its number, so the audit log never speaks of two records with the same one */
const usedNumbers = (tx: Tx, kind: 'payments' | 'expenses') => [
  ...tx.state[kind].map((row) => row.number),
  ...tx.state.auditLogs.filter((l) => l.entityType === kind && l.action === 'delete').map((l) => String(l.oldValues?.number ?? '')),
]

export function requirePositive(amount: number) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Сумата трябва да е по-голяма от нула.')
}

// ─── Buildings ───────────────────────────────────────────────────────────────

export function saveBuilding(tx: Tx, data: NewRow<'buildings'>, id?: string) {
  const before = id ? tx.get('buildings', id) : undefined
  const building = id ? tx.update('buildings', id, data) : tx.insert('buildings', data)

  // Whoever creates or is put in charge of a building needs access to it
  for (const userId of new Set([data.managerId, before ? undefined : tx.actor.id])) {
    const user = tx.find('users', userId)
    if (user && user.role !== 'system_admin' && !user.buildingIds.includes(building.id)) {
      tx.update('users', user.id, { buildingIds: [...user.buildingIds, building.id] })
    }
  }

  tx.log(before ? 'update' : 'create', 'buildings', { id: building.id, name: building.name, buildingId: building.id },
    before && changes(before, building))
  return building
}

export function deleteBuilding(tx: Tx, id: string) {
  const building = tx.get('buildings', id)
  const inUse = tx.state.apartments.some((a) => a.buildingId === id) ||
    tx.state.cashAccounts.some((a) => a.buildingId === id) ||
    tx.state.meetings.some((m) => m.buildingId === id)
  if (inUse) throw new Error('Сградата има апартаменти, каси или събрания и не може да бъде изтрита.')
  for (const key of ['feeRules', 'announcements', 'complaints', 'documents'] as const) {
    for (const row of tx.state[key].filter((r) => r.buildingId === id)) tx.remove(key, row.id)
  }
  for (const user of tx.state.users.filter((u) => u.buildingIds.includes(id))) {
    tx.update('users', user.id, { buildingIds: user.buildingIds.filter((b) => b !== id) })
  }
  tx.remove('buildings', id)
  tx.log('delete', 'buildings', { id, name: building.name })
}

// ─── Apartments, owners, residents ───────────────────────────────────────────

export const apartmentName = (apartment: Apartment) => `Апартамент ${apartment.number}`

function checkShares(tx: Tx, apartmentId: string) {
  const total = sum(currentOwnerships(tx.state, apartmentId), (o) => o.share)
  if (total > 100.001) {
    throw new Error(`Дяловете на собствениците на ап. ${tx.get('apartments', apartmentId).number} надвишават 100% (${formatPercent(total)}).`)
  }
}

export interface OwnerShare {
  ownerId: string
  share: number
}

export function saveApartment(tx: Tx, data: NewRow<'apartments'>, owners: OwnerShare[], id?: string) {
  if (tx.state.apartments.some((a) => a.buildingId === data.buildingId && a.number === data.number && a.id !== id)) {
    throw new Error(`В тази сграда вече има апартамент ${data.number}.`)
  }
  if (new Set(owners.map((o) => o.ownerId)).size !== owners.length) throw new Error('Един собственик е добавен два пъти.')

  const before = id ? tx.get('apartments', id) : undefined
  if (before && before.buildingId !== data.buildingId && tx.state.assessmentItems.some((i) => i.apartmentId === id)) {
    throw new Error('Апартамент с такси не може да бъде преместен в друга сграда.')
  }
  const apartment = id ? tx.update('apartments', id, data) : tx.insert('apartments', data)

  const current = currentOwnerships(tx.state, apartment.id)
  for (const ownership of current) {
    // Past owners stay in the register, with an end date
    if (!owners.some((o) => o.ownerId === ownership.ownerId)) tx.update('ownerships', ownership.id, { endDate: today() })
  }
  for (const { ownerId, share } of owners) {
    const existing = current.find((o) => o.ownerId === ownerId)
    if (!existing) tx.insert('ownerships', { ownerId, apartmentId: apartment.id, share, startDate: today(), acquisitionType: 'purchase' })
    else if (existing.share !== share) tx.update('ownerships', existing.id, { share })
  }
  checkShares(tx, apartment.id)

  tx.log(before ? 'update' : 'create', 'apartments', { id: apartment.id, name: apartmentName(apartment), buildingId: apartment.buildingId },
    before && changes(before, apartment))
  return apartment
}

/** Ideal parts are kept to four decimals, so 100% is a million of these steps */
const PART_STEPS = 10_000

/**
 * Ideal parts by area. What is still free of the 100% goes to the apartments without a value,
 * or with `all` everything is calculated again. Also used for the preview.
 */
export function calculateIdealParts(state: Tx['state'], buildingId: string, all: boolean): { apartment: Apartment; idealParts: number }[] {
  const apartments = state.apartments.filter((a) => a.buildingId === buildingId)
  const targets = apartments.filter((a) => all || a.idealParts === undefined)
  if (targets.length === 0) throw new Error('Всички апартаменти вече имат идеални части.')
  const taken = all ? 0 : sum(apartments, (a) => a.idealParts ?? 0)
  const free = Math.round((100 - taken) * PART_STEPS)
  if (free < targets.length) throw new Error(`Въведените идеални части вече правят ${formatPercent(taken)} и за останалите апартаменти не остава нищо. Преизчислете всички.`)
  const steps = splitAmount(free, targets.map((a) => a.area))
  return targets.map((apartment, i) => ({ apartment, idealParts: (steps[i] ?? 0) / PART_STEPS }))
}

export function fillIdealParts(tx: Tx, buildingId: string, all: boolean) {
  const building = tx.get('buildings', buildingId)
  const changed = calculateIdealParts(tx.state, buildingId, all).filter(({ apartment, idealParts }) => apartment.idealParts !== idealParts)
  // Attendance and votes keep the ideal parts they were counted with, so these must not change halfway
  if (tx.state.meetings.some((m) => m.buildingId === buildingId && isVotingOpen(m) && m.attendance.some((a) => changed.some((c) => c.apartment.id === a.apartmentId)))) {
    throw new Error('В момента се гласува на общо събрание. Преизчислете идеалните части, след като приключи.')
  }
  for (const { apartment, idealParts } of changed) tx.update('apartments', apartment.id, { idealParts })
  tx.log('update', 'apartments', { id: buildingId, name: `Идеални части по площ, ${building.name}`, buildingId }, {
    oldValues: Object.fromEntries(changed.map(({ apartment }) => [apartment.number, apartment.idealParts ?? null])),
    newValues: Object.fromEntries(changed.map(({ apartment, idealParts }) => [apartment.number, idealParts])),
  })
}

/** Sums and votes that go by ideal parts would be wrong if some apartments have none */
function requireIdealParts(apartments: Apartment[]) {
  const missing = apartments.filter((a) => a.idealParts === undefined).sort(byNumber)
  if (missing.length === 0) return
  const names = missing.slice(0, 5).map((a) => a.number).join(', ')
  throw new Error(`Няма идеални части за ап. ${names}${missing.length > 5 ? ` и още ${missing.length - 5}` : ''}. Въведете ги или ги изчислете в „Апартаменти“.`)
}

const partsOf = (apartment: Apartment) => {
  requireIdealParts([apartment])
  return apartment.idealParts!
}

export function deleteApartment(tx: Tx, id: string) {
  const apartment = tx.get('apartments', id)
  if (tx.state.assessmentItems.some((i) => i.apartmentId === id) || tx.state.payments.some((p) => p.apartmentId === id)) {
    throw new Error('Апартаментът има финансова история и не може да бъде изтрит.')
  }
  for (const ownership of tx.state.ownerships.filter((o) => o.apartmentId === id)) tx.remove('ownerships', ownership.id)
  for (const resident of tx.state.residents.filter((r) => r.apartmentId === id)) tx.update('residents', resident.id, { apartmentId: undefined })
  tx.remove('apartments', id)
  tx.log('delete', 'apartments', { id, name: apartmentName(apartment), buildingId: apartment.buildingId })
}

export type OwnershipInput = Omit<NewRow<'ownerships'>, 'ownerId'> & { id?: string }

export function saveOwner(tx: Tx, data: NewRow<'owners'>, ownerships: OwnershipInput[], id?: string) {
  const before = id ? tx.get('owners', id) : undefined
  const owner = id ? tx.update('owners', id, data) : tx.insert('owners', data)

  const kept = new Set(ownerships.map((o) => o.id))
  const existing: Ownership[] = tx.state.ownerships.filter((o) => o.ownerId === owner.id)
  for (const ownership of existing.filter((o) => !kept.has(o.id) && !o.endDate)) {
    tx.update('ownerships', ownership.id, { endDate: today() })
  }
  for (const { id: ownershipId, ...ownership } of ownerships) {
    if (ownership.endDate && ownership.endDate < ownership.startDate) throw new Error('Крайната дата на собствеността е преди началната.')
    const row = { ...ownership, endDate: ownership.endDate || undefined, ownerId: owner.id }
    if (ownershipId) tx.update('ownerships', ownershipId, row)
    else tx.insert('ownerships', row)
  }
  const active = ownerships.filter((o) => !o.endDate).map((o) => o.apartmentId)
  if (new Set(active).size !== active.length) throw new Error('Един апартамент е добавен два пъти.')
  for (const apartmentId of new Set(ownerships.map((o) => o.apartmentId))) checkShares(tx, apartmentId)

  tx.log(before ? 'update' : 'create', 'owners', { id: owner.id, name: ownerName(owner) }, before && changes(before, owner))
  return owner
}

/** The share a new owner gets unless someone decides otherwise: what is still free, or as much as everyone else */
export function suggestedShare(current: Pick<Ownership, 'share'>[]): number {
  const free = Math.round((100 - sum(current, (o) => o.share)) * 100) / 100
  // Less than 1% is only left over from rounding
  return free >= 1 ? free : Math.floor(10_000 / (current.length + 1)) / 100
}

/** What the current owners keep when someone new gets a share. They give up only what is missing, each in proportion to their own. */
export function sharesAfter<T extends Pick<Ownership, 'share'>>(current: T[], share: number): { ownership: T; share: number }[] {
  const total = sum(current, (o) => o.share)
  if (total + share <= 100) return current.map((ownership) => ({ ownership, share: ownership.share }))
  const parts = splitAmount(Math.round((100 - share) * 100), current.map((o) => o.share))
  return current.map((ownership, i) => ({ ownership, share: parts[i]! / 100 }))
}

/** Registers a new owner and makes room for their share of the apartment */
function addOwner(tx: Tx, person: { name: string; email: string; phone?: string }, apartmentId: string, share: number) {
  const apartment = tx.get('apartments', apartmentId)
  const names = person.name.trim().split(/\s+/)
  if (names.length < 2) throw new Error('Въведете име и фамилия на собственика.')
  const kept = sharesAfter(currentOwnerships(tx.state, apartmentId), share)
  if (share <= 0 || share > 100 || kept.some((k) => k.share <= 0)) throw new Error('За всеки собственик трябва да остане дял.')
  const describe = () => currentOwnerships(tx.state, apartmentId).map((o) => `${ownerName(tx.find('owners', o.ownerId))} ${formatPercent(o.share)}`).join(', ')

  const before = describe()
  const owner = saveOwner(tx, { firstName: names.slice(0, -1).join(' '), lastName: names.at(-1)!, email: person.email, phone: person.phone ?? '', isCompany: false }, [])
  for (const { ownership, share: next } of kept) if (next !== ownership.share) tx.update('ownerships', ownership.id, { share: next })
  tx.insert('ownerships', { ownerId: owner.id, apartmentId, share, startDate: today(), acquisitionType: 'purchase' })
  checkShares(tx, apartmentId)
  tx.log('update', 'apartments', { id: apartmentId, name: apartmentName(apartment), buildingId: apartment.buildingId }, { oldValues: { owners: before || null }, newValues: { owners: describe() } })
  return owner
}

export function deleteOwner(tx: Tx, id: string) {
  const owner = tx.get('owners', id)
  if (tx.state.ownerships.some((o) => o.ownerId === id)) {
    throw new Error('Собственикът е свързан с имоти. Историята на собствеността се пази и той не може да бъде изтрит.')
  }
  if (tx.state.users.some((u) => u.ownerId === id)) throw new Error('Собственикът има потребителски профил.')
  tx.remove('owners', id)
  tx.log('delete', 'owners', { id, name: ownerName(owner) })
}

export function saveResident(tx: Tx, data: NewRow<'residents'>, id?: string) {
  if (data.moveInDate && data.moveOutDate && data.moveOutDate < data.moveInDate) {
    throw new Error('Датата на напускане е преди датата на настаняване.')
  }
  const before = id ? tx.get('residents', id) : undefined
  const resident = id ? tx.update('residents', id, data) : tx.insert('residents', data)
  tx.log(before ? 'update' : 'create', 'residents', {
    id: resident.id, name: `${resident.firstName} ${resident.lastName}`, buildingId: tx.find('apartments', resident.apartmentId)?.buildingId,
  }, before && changes(before, resident))
  return resident
}

export function deleteResident(tx: Tx, id: string) {
  const resident = tx.get('residents', id)
  if (tx.state.users.some((u) => u.residentId === id)) {
    throw new Error('Живущият има потребителски профил. Въведете дата на напускане вместо изтриване.')
  }
  tx.remove('residents', id)
  tx.log('delete', 'residents', { id, name: `${resident.firstName} ${resident.lastName}` })
}

// ─── Fees and charges ────────────────────────────────────────────────────────

export function calculateFee(method: Exclude<CalculationMethod, 'split'>, rates: FeeRates, apartment: Pick<Apartment, 'idealParts' | 'area' | 'dogs'>, persons: number): number {
  const parts = {
    fixed: rates.fixedAmount,
    per_person: rates.amountPerPerson * persons + (rates.amountPerDog ?? 0) * (apartment.dogs ?? 0),
    ideal_parts: rates.amountPerIdealPart * (apartment.idealParts ?? 0),
    area: rates.amountPerSqm * apartment.area,
  }
  return Math.round(method === 'hybrid' ? parts.fixed + parts.per_person + parts.ideal_parts + parts.area : parts[method])
}

/** Extraordinary fees and interest are charged once, all others every month */
export const isOneOff = (feeType: Pick<FeeType, 'category'>) => feeType.category === 'extraordinary' || feeType.category === 'penalty'

/** monthly: sent on its own, once: sent when it is created, manual: only when a person sends it */
export type Repeat = 'monthly' | 'once' | 'manual'

export const feeRule = (state: Pick<AppState, 'feeRules'>, feeTypeId: string) => state.feeRules.find((r) => r.feeTypeId === feeTypeId)
export const feeRepeat = (feeType: FeeType, rule?: FeeRule): Repeat => (isOneOff(feeType) ? 'once' : rule?.nextPeriod ? 'monthly' : 'manual')
export const isFeeActive = (feeType: FeeType, rule?: FeeRule) => feeType.isActive && rule?.isActive !== false

/** The month a fee is first sent for when it is saved like this. Never one that was already sent, or taken back. */
export function firstSending(state: Tx['state'], repeat: Repeat, feeTypeId?: string): string | undefined {
  if (repeat === 'manual') return undefined
  const sent = feeTypeId ? state.assessments.filter((a) => a.feeTypeId === feeTypeId) : []
  if (repeat === 'once') return sent.length ? undefined : currentPeriod()
  const planned = feeTypeId && feeRule(state, feeTypeId)?.nextPeriod
  return planned || (sent.some((a) => a.period === currentPeriod()) ? nextPeriod(currentPeriod()) : currentPeriod())
}

export interface FeeInput extends FeeRates {
  name: string
  description?: string
  category: FeeCategory
  calculationMethod: CalculationMethod
  split?: Split
  repeat: Repeat
}

/**
 * Saves a fee with its price and sends it when it is due.
 * @param sending what the person saw and confirmed. Left out when nothing is sent now.
 */
export function saveFee(tx: Tx, { name, description, category, repeat, ...price }: FeeInput, id?: string, sending?: { dueDate: string; total: number }): FeeType {
  const building = tx.state.buildings[0]
  if (!building) throw new Error('Първо въведете сградата.')
  const before = id ? tx.get('feeTypes', id) : undefined
  const oldRule = id ? feeRule(tx.state, id) : undefined
  if (name !== before?.name && tx.state.feeTypes.some((f) => f.id !== id && f.name.toLowerCase() === name.toLowerCase())) throw new Error(`Вече има такса „${name}“.`)
  if (price.calculationMethod === 'split') requirePositive(price.split?.total ?? 0)
  else if (calculateFee(price.calculationMethod, price, { idealParts: 1, area: 1, dogs: 1 }, 1) <= 0) throw new Error('Въведете сума.')
  if ((repeat === 'once') !== isOneOff({ category })) category = repeat === 'once' ? 'extraordinary' : 'monthly'

  const start = firstSending(tx.state, repeat, id)
  const type = { name, description, category, defaultCalculationMethod: price.calculationMethod, isActive: before ? isFeeActive(before, oldRule) : true }
  const feeType = before ? tx.update('feeTypes', before.id, type) : tx.insert('feeTypes', { ...type, code: nextNumber(tx.state.feeTypes.map((f) => f.code), 'ТАКСА') })
  const row = { ...price, buildingId: building.id, feeTypeId: feeType.id, isActive: true, nextPeriod: start }
  const rule = oldRule ? tx.update('feeRules', oldRule.id, row) : tx.insert('feeRules', row)
  tx.log(before ? 'update' : 'create', 'feeTypes', { id: feeType.id, name, buildingId: building.id }, before && changes({ ...oldRule, ...before }, { ...rule, ...feeType }))

  const count = tx.state.assessments.length
  addAutomaticCharges(tx, sending?.dueDate)
  const sent = tx.state.assessments.slice(count).find((a) => a.feeTypeId === feeType.id)
  if ((sent ? totalOf(tx, sent.id) : 0) !== (sending?.total ?? 0)) throw amountsChanged(name)
  return feeType
}

/** A stopped fee is not sent. When it starts again, the months in between are not sent later. */
export function setFeeActive(tx: Tx, id: string, isActive: boolean) {
  const before = tx.get('feeTypes', id)
  const feeType = tx.update('feeTypes', id, { isActive })
  const rule = feeRule(tx.state, id)
  if (rule && isActive) tx.update('feeRules', rule.id, { isActive: true })
  tx.log('update', 'feeTypes', feeType, changes(before, feeType))
}

export function deleteFee(tx: Tx, id: string) {
  const feeType = tx.get('feeTypes', id)
  if (tx.state.assessments.some((a) => a.feeTypeId === id)) throw new Error('Тази такса вече е изпращана. Спрете я, вместо да я изтривате.')
  for (const rule of tx.state.feeRules.filter((r) => r.feeTypeId === id)) tx.remove('feeRules', rule.id)
  tx.remove('feeTypes', id)
  tx.log('delete', 'feeTypes', feeType)
}

/** The owner has looked at the fees, so they are no longer new */
export function markFeesSeen(tx: Tx) {
  tx.update('users', tx.actor.id, { feesSeenAt: new Date().toISOString() })
}

const totalOf = (tx: Tx, assessmentId: string) => sum(tx.state.assessmentItems.filter((i) => i.assessmentId === assessmentId), (i) => i.amount)
const amountsChanged = (name: string) => new Error(`Сумите за „${name}“ се промениха междувременно. Прегледайте ги и опитайте отново.`)

export const hasChargesDue = (state: AppState) => state.feeRules.some((r) => r.nextPeriod !== undefined && r.nextPeriod <= currentPeriod())

/**
 * Charges the automatic fees up to this month, also for months when nobody opened the app.
 * Like the monthly expenses it runs before every request, so it must not fail. A fee that cannot be calculated
 * is not tried again for that month: it waits until someone has completed the data and sends it.
 * @param dueDate the end of this month if left out
 */
export function addAutomaticCharges(tx: Tx, dueDate = endOfPeriod(currentPeriod())) {
  for (const { id, buildingId, feeTypeId, nextPeriod: start } of tx.state.feeRules) {
    if (!start || start > currentPeriod()) continue
    const feeType = tx.find('feeTypes', feeTypeId)
    const once = !!feeType && isOneOff(feeType)
    let period = start
    for (; period <= currentPeriod(); period = nextPeriod(period)) {
      if (feeType?.isActive && !tx.state.assessments.some((a) => a.feeTypeId === feeTypeId && a.period === period)) {
        // Nobody could see a missed month's charge in time, so it is due with this month's
        try { generateAssessment(tx, { buildingId, feeTypeId, period, dueDate }) } catch { /* see above */ }
      }
      if (once) break
    }
    tx.update('feeRules', id, { nextPeriod: once ? undefined : period })
  }
}

export interface AssessmentInput {
  buildingId: string
  feeTypeId: string
  period: string
  dueDate: string
  /** Set to share another total this time. Otherwise the fee's own price is used. */
  split?: Split
}

export function describeRates(method: CalculationMethod, rates: FeeRates & { split?: Split }): string {
  if (method === 'split') return rates.split ? describeSplit(rates.split) : ''
  const parts = {
    fixed: `${formatCurrency(rates.fixedAmount)} на апартамент`,
    per_person: [
      (rates.amountPerPerson || !rates.amountPerDog) && `${formatCurrency(rates.amountPerPerson)} на живущ`,
      rates.amountPerDog && `${formatCurrency(rates.amountPerDog)} на куче`,
    ].filter(Boolean).join(' + '),
    ideal_parts: `${formatCurrency(rates.amountPerIdealPart)} на 1% идеални части`,
    area: `${formatCurrency(rates.amountPerSqm)} на кв.м`,
  }
  if (method !== 'hybrid') return parts[method]
  return [
    rates.fixedAmount && parts.fixed, (rates.amountPerPerson || rates.amountPerDog) && parts.per_person,
    rates.amountPerIdealPart && parts.ideal_parts, rates.amountPerSqm && parts.area,
  ].filter(Boolean).join(' + ')
}

const describeSplit = ({ total, by }: Split) => `${formatCurrency(total)}, разпределени ${DISTRIBUTION_TEXT[by]}`
const DISTRIBUTION_TEXT: Record<Distribution, string> = {
  equal: 'поравно', ideal_parts: 'според идеалните части', area: 'според площта', per_person: 'според броя живущи',
}

/** The amounts an assessment would create. Also used for the preview in the form. */
export function calculateAssessment(state: Tx['state'], input: AssessmentInput): { formula: string; items: { apartment: Apartment; amount: number }[] } {
  const apartments = state.apartments.filter((a) => a.buildingId === input.buildingId)
  if (apartments.length === 0) throw new Error('В сградата няма апартаменти.')
  const persons = (a: Apartment) => peopleCount(state, a)

  let amounts: number[]
  let formula: string
  const rule = input.split ? undefined : state.feeRules.find((r) => r.buildingId === input.buildingId && r.feeTypeId === input.feeTypeId && r.isActive)
  if (!input.split && !rule) throw new Error('Таксата още няма цена.')
  const split = input.split ?? (rule?.calculationMethod === 'split' ? rule.split : undefined)
  if (split || !rule || rule.calculationMethod === 'split') {
    const { total, by } = split ?? { total: 0, by: 'equal' }
    requirePositive(total)
    if (by === 'ideal_parts') requireIdealParts(apartments)
    const weights = apartments.map((a) => (by === 'equal' ? 1 : by === 'ideal_parts' ? partsOf(a) : by === 'area' ? a.area : persons(a)))
    if (sum(weights, (w) => w) <= 0) throw new Error('Няма данни, по които сумата да бъде разпределена.')
    amounts = splitAmount(total, weights)
    formula = describeSplit({ total, by })
  } else {
    const method = rule.calculationMethod
    if (method === 'ideal_parts' || (method === 'hybrid' && rule.amountPerIdealPart > 0)) requireIdealParts(apartments)
    amounts = apartments.map((a) => calculateFee(method, rule, a, persons(a)))
    formula = describeRates(method, rule)
  }

  const items = apartments.map((apartment, i) => ({ apartment, amount: amounts[i] ?? 0 })).filter((i) => i.amount > 0)
  if (items.length === 0) throw new Error('Изчислената сума за всички апартаменти е нула.')
  return { formula, items }
}

/** @param confirmed the total the person saw. If it is different by now, nothing is sent. */
export function generateAssessment(tx: Tx, input: AssessmentInput, confirmed?: number) {
  const { buildingId, feeTypeId, period, dueDate } = input
  const feeType = tx.get('feeTypes', feeTypeId)
  if (tx.state.assessments.some((a) => a.buildingId === buildingId && a.feeTypeId === feeTypeId && a.period === period && a.status !== 'cancelled')) {
    throw new Error(`„${feeType.name}“ вече е изпратена за ${formatPeriod(period)}`)
  }
  const { formula, items } = calculateAssessment(tx.state, input)
  if (confirmed !== undefined && sum(items, (i) => i.amount) !== confirmed) throw amountsChanged(feeType.name)
  const assessment = tx.insert('assessments', { buildingId, feeTypeId, period, dueDate, status: 'published', formula })
  for (const { apartment, amount } of items) tx.insert('assessmentItems', { assessmentId: assessment.id, apartmentId: apartment.id, amount })
  for (const { apartment } of items) allocateCredit(tx, apartment.id)
  tx.log('assessment', 'assessments', { id: assessment.id, name: `${feeType.name}, ${formatPeriod(period)}`, buildingId },
    { newValues: { apartments: items.length, total: sum(items, (i) => i.amount), formula } })
  return assessment
}

export interface MonthlyFee {
  feeType: FeeType
  formula: string
  items: { apartment: Apartment; amount: number }[]
  total: number
  /** Why it cannot be charged */
  problem?: string
  /** Someone already took it back for this month, so it is not suggested again */
  wasCancelled: boolean
  isAutomatic: boolean
}

/** The fees with an active rule that are not charged yet for a month. One-off fees are left out. */
export function monthlyFees(state: Tx['state'], buildingId: string, period: string): MonthlyFee[] {
  return state.feeRules.filter((r) => r.buildingId === buildingId && r.isActive).flatMap((rule) => {
    const feeType = state.feeTypes.find((f) => f.id === rule.feeTypeId)
    if (!feeType?.isActive || isOneOff(feeType)) return []
    const charged = state.assessments.filter((a) => a.buildingId === buildingId && a.feeTypeId === feeType.id && a.period === period)
    if (charged.some((a) => a.status !== 'cancelled')) return []
    const fee = { feeType, wasCancelled: charged.length > 0, isAutomatic: rule.nextPeriod !== undefined }
    try {
      const { formula, items } = calculateAssessment(state, { buildingId, feeTypeId: feeType.id, period, dueDate: '' })
      return [{ ...fee, formula, items, total: sum(items, (i) => i.amount) }]
    } catch (error) {
      return [{ ...fee, formula: '', items: [], total: 0, problem: (error as Error).message }]
    }
  })
}

export interface MonthInput {
  buildingId: string
  period: string
  dueDate: string
  /** The totals the person saw and confirmed */
  fees: { feeTypeId: string; total: number }[]
}

/** Charges several fees for one month. Either all of them are charged or none. */
export function generateMonth(tx: Tx, { buildingId, period, dueDate, fees }: MonthInput) {
  if (fees.length === 0) throw new Error('Изберете поне една такса.')
  for (const { feeTypeId, total } of fees) {
    generateAssessment(tx, { buildingId, feeTypeId, period, dueDate }, total)
  }
}

/** Takes the charges back. What was already paid for them becomes credit. */
export function cancelAssessment(tx: Tx, id: string, reason: string) {
  const assessment = tx.get('assessments', id)
  if (assessment.status === 'cancelled') throw new Error('Таксата вече е анулирана.')
  if (!reason.trim()) throw new Error('Въведете причина.')
  const itemIds = new Set(tx.state.assessmentItems.filter((i) => i.assessmentId === id).map((i) => i.id))
  const affected = new Set<string>()
  for (const payment of tx.state.payments.filter((p) => p.status === 'completed' && p.allocations.some((a) => itemIds.has(a.assessmentItemId)))) {
    tx.update('payments', payment.id, { allocations: payment.allocations.filter((a) => !itemIds.has(a.assessmentItemId)) })
    affected.add(payment.apartmentId)
  }
  tx.update('assessments', id, { status: 'cancelled' })
  for (const apartmentId of affected) allocateCredit(tx, apartmentId)
  tx.log('cancel', 'assessments', {
    id, name: `${tx.get('feeTypes', assessment.feeTypeId).name}, ${formatPeriod(assessment.period)}`, buildingId: assessment.buildingId,
  }, { newValues: { reason } })
}

// ─── Payments ────────────────────────────────────────────────────────────────

export interface OpenCharge {
  item: AssessmentItem
  assessment: Assessment
  due: number
}

/** Unpaid charges of an apartment, oldest first */
export function openCharges(state: Tx['state'], ledger: ReturnType<typeof getLedger>, apartmentId: string): OpenCharge[] {
  const assessments = new Map(state.assessments.map((a) => [a.id, a]))
  return state.assessmentItems
    .filter((item) => item.apartmentId === apartmentId)
    .map((item) => ({ item, assessment: assessments.get(item.assessmentId)!, due: itemDue(ledger, item) }))
    .filter((c) => c.assessment?.status === 'published' && c.due > 0)
    .sort((a, b) => a.assessment.dueDate.localeCompare(b.assessment.dueDate) || a.assessment.period.localeCompare(b.assessment.period))
}

/** Uses unallocated money to pay the oldest charges. */
export function allocateCredit(tx: Tx, apartmentId: string) {
  const charges = openCharges(tx.state, ledgerOf(tx), apartmentId)
  const payments = tx.state.payments
    .filter((p) => p.apartmentId === apartmentId && p.status === 'completed')
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate))
  for (const payment of payments) {
    let left = payment.amount - sum(payment.allocations, (a) => a.amount)
    if (left <= 0) continue
    const allocations = payment.allocations.map((a) => ({ ...a }))
    for (const charge of charges) {
      const amount = Math.min(left, charge.due)
      if (amount <= 0) continue
      const existing = allocations.find((a) => a.assessmentItemId === charge.item.id)
      if (existing) existing.amount += amount
      else allocations.push({ assessmentItemId: charge.item.id, amount })
      charge.due -= amount
      left -= amount
    }
    if (allocations.length || payment.allocations.length) tx.update('payments', payment.id, { allocations })
  }
}

export function requireAccount(tx: Tx, accountId: string, buildingId: string): CashAccount {
  const account = tx.get('cashAccounts', accountId)
  if (account.buildingId !== buildingId) throw new Error('Сметката е на друга сграда.')
  if (!account.isActive) throw new Error(`„${account.name}“ е деактивирана.`)
  return account
}

function requireFunds(tx: Tx, account: CashAccount, amount: number) {
  const available = ledgerOf(tx).balanceByAccount.get(account.id) ?? 0
  if (available < amount) throw new Error(`Недостатъчна наличност в „${account.name}“: ${formatCurrency(available)}.`)
}

export type PaymentInput = Pick<Payment, 'apartmentId' | 'payerName' | 'amount' | 'paymentDate' | 'paymentMethod' | 'reference' | 'cashAccountId'> & {
  /** Leave out to pay the oldest charges first */
  allocations?: PaymentAllocation[]
}

export function registerPayment(tx: Tx, input: PaymentInput) {
  requirePositive(input.amount)
  if (input.paymentDate > today()) throw new Error('Датата на плащането е в бъдещето.')
  const apartment = tx.get('apartments', input.apartmentId)
  requireAccount(tx, input.cashAccountId, apartment.buildingId)

  const allocations = (input.allocations ?? []).filter((a) => a.amount !== 0)
  if (allocations.length) {
    const due = new Map(openCharges(tx.state, ledgerOf(tx), apartment.id).map((c) => [c.item.id, c.due]))
    for (const { assessmentItemId, amount } of allocations) {
      requirePositive(amount)
      if (amount > (due.get(assessmentItemId) ?? 0)) throw new Error('Разпределената сума е по-голяма от задължението.')
    }
    if (sum(allocations, (a) => a.amount) > input.amount) throw new Error('Разпределената сума е по-голяма от плащането.')
  }

  const payment = tx.insert('payments', {
    ...input,
    number: nextNumber(usedNumbers(tx, 'payments'), 'ПЛ'),
    buildingId: apartment.buildingId,
    status: 'completed',
    allocations,
    receivedBy: tx.actor.name,
  })
  tx.insert('transactions', {
    cashAccountId: payment.cashAccountId,
    buildingId: payment.buildingId,
    type: 'income',
    amount: payment.amount,
    date: payment.paymentDate,
    description: `Плащане ${payment.number}, ап. ${apartment.number}`,
    paymentId: payment.id,
  })
  if (!input.allocations) allocateCredit(tx, apartment.id)
  tx.log('payment', 'payments', { id: payment.id, name: `${payment.number}, ап. ${apartment.number}`, buildingId: payment.buildingId },
    { newValues: { amount: payment.amount, payer: payment.payerName } })
  return tx.get('payments', payment.id)
}

/** The original stays and an opposite transaction is added. Only an administrator can delete a payment, see admin.ts. */
export function stornoPayment(tx: Tx, id: string, reason: string) {
  const payment = tx.get('payments', id)
  if (payment.status === 'storno') throw new Error('Плащането вече е сторнирано.')
  if (!reason.trim()) throw new Error('Въведете причина за сторнирането.')
  requireFunds(tx, tx.get('cashAccounts', payment.cashAccountId), payment.amount)
  tx.update('payments', id, { status: 'storno', stornoReason: reason.trim(), stornoAt: new Date().toISOString() })
  tx.insert('transactions', {
    cashAccountId: payment.cashAccountId,
    buildingId: payment.buildingId,
    type: 'income_reversal',
    amount: payment.amount,
    date: today(),
    description: `Сторно на ${payment.number}: ${reason.trim()}`,
    paymentId: id,
  })
  allocateCredit(tx, payment.apartmentId)
  tx.log('storno', 'payments', { id, name: payment.number, buildingId: payment.buildingId }, { newValues: { reason, amount: payment.amount } })
}

// ─── Expenses ────────────────────────────────────────────────────────────────

export type ExpenseInput = Omit<NewRow<'expenses'>, 'number' | 'status' | 'totalAmount' | 'paidAt' | 'cancelReason' | 'recurringId'>

function checkExpense(tx: Tx, input: Pick<Expense, 'amount' | 'vatAmount' | 'cashAccountId' | 'buildingId'>) {
  requirePositive(input.amount)
  if (input.vatAmount < 0) throw new Error('ДДС не може да е отрицателно.')
  requireAccount(tx, input.cashAccountId, input.buildingId)
}

/** @param monthly also add it again every month from now on */
export function saveExpense(tx: Tx, input: ExpenseInput, id?: string, monthly = false): Expense {
  checkExpense(tx, input)
  const data = { ...input, totalAmount: input.amount + input.vatAmount }
  const before = id ? tx.get('expenses', id) : undefined
  if (before && before.status !== 'pending') throw new Error('Само неплатен разход може да се редактира.')
  const expense = id
    ? tx.update('expenses', id, data)
    : tx.insert('expenses', { ...data, number: nextNumber(usedNumbers(tx, 'expenses'), 'РЗ'), status: 'pending' })
  tx.log(before ? 'update' : 'create', 'expenses', { id: expense.id, name: `${expense.number}, ${expense.description}`, buildingId: expense.buildingId },
    before ? changes(before, expense) : { newValues: { total: expense.totalAmount } })
  if (monthly) repeatExpense(tx, expense.id)
  return expense
}

/** The first month a repeated expense is added for. Months that have already passed are not filled in. */
export function firstRepeat(expense: Pick<Expense, 'date'>): string {
  const following = nextPeriod(expense.date.slice(0, 7))
  return following > currentPeriod() ? following : currentPeriod()
}

/** Adds the same expense again every month */
export function repeatExpense(tx: Tx, id: string): RecurringExpense {
  const expense = tx.get('expenses', id)
  if (expense.status === 'cancelled') throw new Error('Анулиран разход не може да се повтаря.')
  if (tx.find('recurringExpenses', expense.recurringId)) throw new Error('Разходът вече се повтаря всеки месец.')
  const { buildingId, supplierId, cashAccountId, amount, vatAmount, category, description, dueDate } = expense
  const recurring = tx.insert('recurringExpenses', {
    buildingId, supplierId, cashAccountId, amount, vatAmount, category, description,
    dueDay: dueDate ? Number(dueDate.slice(8, 10)) : undefined, nextPeriod: firstRepeat(expense),
  })
  tx.update('expenses', id, { recurringId: recurring.id })
  tx.log('create', 'recurringExpenses', { id: recurring.id, name: description, buildingId }, { newValues: { total: amount + vatAmount } })
  addMonthlyExpenses(tx)
  return recurring
}

/** Changes what is added from now on. Expenses that are already in the list stay as they are. */
export function saveRecurring(tx: Tx, input: Omit<NewRow<'recurringExpenses'>, 'nextPeriod'>, id: string): RecurringExpense {
  checkExpense(tx, input)
  const before = tx.get('recurringExpenses', id)
  const recurring = tx.update('recurringExpenses', id, input)
  tx.log('update', 'recurringExpenses', { id, name: recurring.description, buildingId: recurring.buildingId }, changes(before, recurring))
  return recurring
}

export function stopRecurring(tx: Tx, id: string) {
  const { description, buildingId } = tx.get('recurringExpenses', id)
  tx.remove('recurringExpenses', id)
  tx.log('delete', 'recurringExpenses', { id, name: description, buildingId })
}

export const hasMonthlyExpensesDue = (state: AppState) => state.recurringExpenses.some((r) => r.nextPeriod <= currentPeriod())

/**
 * Adds the monthly expenses up to this month as unpaid, also for months when nobody opened the app.
 * It runs before every request, so it must not fail: a rule broken here would lock everyone out.
 */
export function addMonthlyExpenses(tx: Tx) {
  for (const recurring of tx.state.recurringExpenses) {
    let period = recurring.nextPeriod
    if (period > currentPeriod()) continue
    for (; period <= currentPeriod(); period = nextPeriod(period)) {
      const { buildingId, supplierId, cashAccountId, amount, vatAmount, category, description, dueDay } = recurring
      const lastDay = Number(endOfPeriod(period).slice(8))
      const expense = tx.insert('expenses', {
        buildingId, supplierId, cashAccountId, amount, vatAmount, category, description, totalAmount: amount + vatAmount,
        date: `${period}-01`, dueDate: dueDay ? `${period}-${String(Math.min(dueDay, lastDay)).padStart(2, '0')}` : undefined,
        number: nextNumber(usedNumbers(tx, 'expenses'), 'РЗ'), status: 'pending', recurringId: recurring.id,
      })
      tx.log('create', 'expenses', { id: expense.id, name: `${expense.number}, ${description}`, buildingId }, { newValues: { total: expense.totalAmount } })
    }
    tx.update('recurringExpenses', recurring.id, { nextPeriod: period })
  }
}

/** Pays several expenses at once, or none of them. `total` is what the person has seen and confirmed. */
export function payExpenses(tx: Tx, ids: string[], total: number) {
  const expenses = [...new Set(ids)].map((id) => tx.get('expenses', id))
  if (expenses.some((e) => e.status !== 'pending') || sum(expenses, (e) => e.totalAmount) !== total) {
    throw new Error('Междувременно някой е променил тези разходи. Прегледайте ги отново.')
  }
  for (const accountId of new Set(expenses.map((e) => e.cashAccountId))) {
    const own = expenses.filter((e) => e.cashAccountId === accountId)
    requireFunds(tx, requireAccount(tx, accountId, own[0]!.buildingId), sum(own, (e) => e.totalAmount))
  }
  for (const expense of expenses) payExpense(tx, expense.id)
}

export function payExpense(tx: Tx, id: string, date = today()) {
  const expense = tx.get('expenses', id)
  if (expense.status !== 'pending') throw new Error('Разходът не чака плащане.')
  if (date > today()) throw new Error('Датата на плащане е в бъдещето.')
  const account = requireAccount(tx, expense.cashAccountId, expense.buildingId)
  requireFunds(tx, account, expense.totalAmount)
  tx.update('expenses', id, { status: 'paid', paidAt: date })
  tx.insert('transactions', {
    cashAccountId: account.id,
    buildingId: expense.buildingId,
    type: 'expense',
    amount: expense.totalAmount,
    date,
    description: `${expense.number}: ${expense.description}`,
    expenseId: id,
  })
  tx.log('payment', 'expenses', { id, name: `${expense.number}, ${expense.description}`, buildingId: expense.buildingId },
    { newValues: { total: expense.totalAmount } })
}

export function cancelExpense(tx: Tx, id: string, reason: string) {
  const expense = tx.get('expenses', id)
  if (expense.status === 'cancelled') throw new Error('Разходът вече е анулиран.')
  if (!reason.trim()) throw new Error('Въведете причина.')
  if (expense.status === 'paid') {
    tx.insert('transactions', {
      cashAccountId: expense.cashAccountId,
      buildingId: expense.buildingId,
      type: 'expense_reversal',
      amount: expense.totalAmount,
      date: today(),
      description: `Сторно на ${expense.number}: ${reason.trim()}`,
      expenseId: id,
    })
  }
  tx.update('expenses', id, { status: 'cancelled', cancelReason: reason.trim() })
  tx.log('storno', 'expenses', { id, name: `${expense.number}, ${expense.description}`, buildingId: expense.buildingId }, { newValues: { reason } })
}

export function saveSupplier(tx: Tx, data: NewRow<'suppliers'>) {
  if (tx.state.suppliers.some((s) => s.name.toLowerCase() === data.name.toLowerCase())) throw new Error('Вече има доставчик с това име.')
  const supplier = tx.insert('suppliers', data)
  tx.log('create', 'suppliers', supplier)
  return supplier
}

// ─── Accounts and funds ──────────────────────────────────────────────────────

export function saveAccount(tx: Tx, data: NewRow<'cashAccounts'>, id?: string) {
  const before = id ? tx.get('cashAccounts', id) : undefined
  if (before && before.initialBalance !== data.initialBalance && tx.state.transactions.some((t) => t.cashAccountId === id)) {
    throw new Error('Началното салдо не може да се променя след първото движение. Използвайте касова ревизия.')
  }
  const account = id ? tx.update('cashAccounts', id, data) : tx.insert('cashAccounts', data)
  tx.log(before ? 'update' : 'create', 'cashAccounts', account, before && changes(before, account))
  return account
}

export interface TransferInput {
  fromId: string
  toId: string
  amount: number
  description?: string
  targetFundId?: string
}

export function transfer(tx: Tx, { fromId, toId, amount, description, targetFundId }: TransferInput) {
  requirePositive(amount)
  if (fromId === toId) throw new Error('Изберете две различни сметки.')
  const from = tx.get('cashAccounts', fromId)
  const to = requireAccount(tx, toId, from.buildingId)
  requireAccount(tx, fromId, from.buildingId)
  requireFunds(tx, from, amount)
  const shared = { buildingId: from.buildingId, amount, date: today(), transferId: generateId() }
  const note = description?.trim() ? `: ${description.trim()}` : ''
  tx.insert('transactions', { ...shared, cashAccountId: fromId, type: 'transfer_out', description: `Прехвърляне към ${to.name}${note}` })
  // The fund counts only the money that arrives
  tx.insert('transactions', { ...shared, cashAccountId: toId, type: 'transfer_in', description: `Прехвърляне от ${from.name}${note}`, targetFundId })
  tx.log('transfer', 'cashAccounts', { id: fromId, name: `${from.name} → ${to.name}`, buildingId: from.buildingId }, { newValues: { amount } })
}

/** Records a physical count. A difference becomes a documented adjustment. */
export function reconcileAccount(tx: Tx, id: string, counted: number, reason: string) {
  const account = tx.get('cashAccounts', id)
  if (counted < 0) throw new Error('Преброената сума не може да е отрицателна.')
  const recorded = ledgerOf(tx).balanceByAccount.get(id) ?? 0
  const difference = counted - recorded
  if (difference !== 0) {
    if (!reason.trim()) throw new Error('При разлика е нужно основание.')
    tx.insert('transactions', {
      cashAccountId: id, buildingId: account.buildingId, type: 'adjustment', amount: difference, date: today(),
      description: `Касова ревизия: ${reason.trim()}`,
    })
  }
  tx.log('update', 'cashAccounts', { id, name: `Ревизия на ${account.name}`, buildingId: account.buildingId },
    { oldValues: { balance: recorded }, newValues: { balance: counted, reason: reason.trim() } })
  return difference
}

export function saveFund(tx: Tx, data: NewRow<'targetFunds'>, id?: string) {
  requirePositive(data.targetAmount)
  requireAccount(tx, data.cashAccountId, data.buildingId)
  const before = id ? tx.get('targetFunds', id) : undefined
  const fund = id ? tx.update('targetFunds', id, data) : tx.insert('targetFunds', data)
  tx.log(before ? 'update' : 'create', 'targetFunds', fund, before && changes(before, fund))
  return fund
}

export function contributeToFund(tx: Tx, fundId: string, fromId: string, amount: number) {
  const fund = tx.get('targetFunds', fundId)
  if (!fund.isActive) throw new Error('Фондът е приключен.')
  transfer(tx, { fromId, toId: fund.cashAccountId, amount, description: fund.name, targetFundId: fundId })
}

// ─── Meetings and voting ─────────────────────────────────────────────────────

export const isVotingOpen = (meeting: Pick<Meeting, 'status'>) => meeting.status === 'published' || meeting.status === 'in_progress'
const hasVotes = (tx: Tx, meetingId: string) => tx.state.votes.some((v) => v.meetingId === meetingId)
const meetingRef = (meeting: Meeting) => ({ id: meeting.id, name: meeting.title, buildingId: meeting.buildingId })

export type MeetingInput = Pick<Meeting, 'buildingId' | 'title' | 'description' | 'meetingType' | 'scheduledAt' | 'location' | 'quorumRule' | 'agendaItems'>

export function saveMeeting(tx: Tx, input: MeetingInput, id?: string) {
  if (input.agendaItems.length === 0) throw new Error('Добавете поне една точка в дневния ред.')
  const before = id ? tx.get('meetings', id) : undefined
  if (before) {
    if (before.status !== 'draft' && before.status !== 'published') throw new Error('Събранието вече не може да се редактира.')
    if (hasVotes(tx, before.id)) throw new Error('Има подадени гласове и събранието не може да се редактира.')
    if (before.attendance.length && before.buildingId !== input.buildingId) throw new Error('Има регистрирани участници и сградата не може да се смени.')
  }
  const meeting = id
    ? tx.update('meetings', id, input)
    : tx.insert('meetings', { ...input, status: 'draft', attendance: [], decisions: [] })
  tx.log(before ? 'update' : 'create', 'meetings', meetingRef(meeting), before && changes(before, meeting))
  return meeting
}

export function publishMeeting(tx: Tx, id: string) {
  const meeting = tx.get('meetings', id)
  if (meeting.status !== 'draft') throw new Error('Събранието вече е обявено.')
  requireIdealParts(tx.state.apartments.filter((a) => a.buildingId === meeting.buildingId))
  tx.update('meetings', id, { status: 'published' })
  tx.insert('announcements', {
    buildingId: meeting.buildingId,
    title: `Покана: ${meeting.title}`,
    content: `Каним ви на общо събрание.\nМясто: ${meeting.location}\n\nДневен ред:\n${meeting.agendaItems.map((a, i) => `${i + 1}. ${a.title}`).join('\n')}`,
    type: 'meeting',
    authorName: tx.actor.name,
    targetRoles: ['owner', 'board_member'],
    isPinned: true,
    publishAt: new Date().toISOString(),
    expiresAt: meeting.scheduledAt,
    readBy: [tx.actor.id],
  })
  tx.log('update', 'meetings', meetingRef(meeting), { oldValues: { status: 'draft' }, newValues: { status: 'published' } })
}

export function startMeeting(tx: Tx, id: string) {
  const meeting = tx.get('meetings', id)
  if (meeting.status !== 'published') throw new Error('Само обявено събрание може да бъде открито.')
  tx.update('meetings', id, { status: 'in_progress' })
  tx.log('update', 'meetings', meetingRef(meeting), { oldValues: { status: 'published' }, newValues: { status: 'in_progress' } })
}

export function cancelMeeting(tx: Tx, id: string) {
  const meeting = tx.get('meetings', id)
  if (meeting.status === 'completed' || meeting.status === 'cancelled') throw new Error('Събранието вече е приключило.')
  tx.update('meetings', id, { status: 'cancelled' })
  tx.log('cancel', 'meetings', meetingRef(meeting))
}

export function setAttendance(tx: Tx, meetingId: string, apartmentId: string, present: boolean, proxyName?: string) {
  const meeting = tx.get('meetings', meetingId)
  if (!isVotingOpen(meeting)) throw new Error('Присъствие се отбелязва само при обявено или открито събрание.')
  const apartment = tx.get('apartments', apartmentId)
  if (apartment.buildingId !== meeting.buildingId) throw new Error('Апартаментът е в друга сграда.')
  if (!present && tx.state.votes.some((v) => v.meetingId === meetingId && v.apartmentId === apartmentId)) {
    throw new Error(`Ап. ${apartment.number} вече е гласувал и не може да бъде премахнат.`)
  }
  const previous = meeting.attendance.find((a) => a.apartmentId === apartmentId)
  const others = meeting.attendance.filter((a) => a.apartmentId !== apartmentId)
  const entry: Attendance = { apartmentId, idealParts: partsOf(apartment), proxyName: proxyName?.trim() || undefined, online: previous?.online }
  tx.update('meetings', meetingId, { attendance: present ? [...others, entry] : others })
}

export function castVote(tx: Tx, meetingId: string, agendaItemId: string, apartmentId: string, choice: VoteChoice) {
  const meeting = tx.get('meetings', meetingId)
  const item = meeting.agendaItems.find((a) => a.id === agendaItemId)
  if (!isVotingOpen(meeting)) throw new Error('Гласуването е приключило.')
  if (item?.type !== 'vote') throw new Error('По тази точка не се гласува.')
  const apartment = tx.get('apartments', apartmentId)
  if (apartment.buildingId !== meeting.buildingId) throw new Error('Апартаментът е в друга сграда.')

  const { role } = tx.actor
  if (role === 'owner') {
    const ownerId = tx.find('users', tx.actor.id)?.ownerId
    if (!ownerId || !ownerApartments(tx.state, ownerId).some((a) => a.id === apartmentId)) {
      throw new Error('Можете да гласувате само за собствените си имоти.')
    }
    if (!meeting.attendance.some((a) => a.apartmentId === apartmentId)) {
      tx.update('meetings', meetingId, { attendance: [...meeting.attendance, { apartmentId, idealParts: partsOf(apartment), online: true }] })
    }
  } else if (role === 'property_manager' || role === 'system_admin') {
    if (!meeting.attendance.some((a) => a.apartmentId === apartmentId)) throw new Error('Първо отбележете, че апартаментът присъства.')
  } else {
    throw new Error('Нямате право да гласувате.')
  }

  const existing = tx.state.votes.find((v) => v.agendaItemId === agendaItemId && v.apartmentId === apartmentId)
  const vote = { meetingId, agendaItemId, apartmentId, idealParts: partsOf(apartment), choice, castBy: tx.actor.name }
  if (existing) tx.update('votes', existing.id, vote)
  else tx.insert('votes', vote)
  tx.log('vote', 'votes', { id: agendaItemId, name: `${item.title}, ап. ${apartment.number}`, buildingId: meeting.buildingId },
    { oldValues: existing && { choice: existing.choice }, newValues: { choice } })
}

/** Locks the votes and turns the voted items into decisions. */
export function completeMeeting(tx: Tx, id: string, notes: string) {
  const meeting = tx.get('meetings', id)
  if (meeting.status !== 'in_progress') throw new Error('Само открито събрание може да бъде приключено.')
  const { reached } = quorum(meeting)
  const votes = tx.state.votes.filter((v) => v.meetingId === id)
  const decisions = meeting.agendaItems.filter((a) => a.type === 'vote').map((item) => {
    const passed = reached && voteResult(meeting, item, votes).passed
    return { id: generateId(), agendaItemId: item.id, title: item.title, passed, status: passed ? 'pending' as const : 'completed' as const }
  })
  tx.update('meetings', id, { status: 'completed', completedAt: new Date().toISOString(), decisions, notes: notes.trim() || undefined })
  tx.log('update', 'meetings', meetingRef(meeting), {
    oldValues: { status: 'in_progress' },
    newValues: { status: 'completed', accepted: decisions.filter((d) => d.passed).length, decisions: decisions.length },
  })
}

export function toggleDecision(tx: Tx, meetingId: string, decisionId: string) {
  const meeting = tx.get('meetings', meetingId)
  const decisions = meeting.decisions.map((d) => d.id === decisionId && d.passed
    ? { ...d, status: d.status === 'completed' ? 'pending' as const : 'completed' as const } : d)
  tx.update('meetings', meetingId, { decisions })
  const changed = decisions.find((d) => d.id === decisionId)
  tx.log('update', 'meetings', { id: meetingId, name: changed?.title ?? meeting.title, buildingId: meeting.buildingId }, { newValues: { status: changed?.status } })
}

export const emptyAgendaItem = (): AgendaItem => ({ id: generateId(), title: '', type: 'vote', majority: 'half_represented' })

// ─── Communication and documents ─────────────────────────────────────────────

export type AnnouncementInput = Pick<NewRow<'announcements'>, 'buildingId' | 'title' | 'content' | 'type' | 'targetRoles' | 'isPinned' | 'expiresAt'>

export function saveAnnouncement(tx: Tx, input: AnnouncementInput, id?: string) {
  const before = id ? tx.get('announcements', id) : undefined
  const announcement = id
    ? tx.update('announcements', id, input)
    : tx.insert('announcements', { ...input, authorName: tx.actor.name, publishAt: new Date().toISOString(), readBy: [tx.actor.id] })
  tx.log(before ? 'update' : 'create', 'announcements', { id: announcement.id, name: announcement.title, buildingId: announcement.buildingId },
    before && changes(before, announcement))
  return announcement
}

export function deleteAnnouncement(tx: Tx, id: string) {
  const announcement = tx.get('announcements', id)
  tx.remove('announcements', id)
  tx.log('delete', 'announcements', { id, name: announcement.title, buildingId: announcement.buildingId })
}

export function markAnnouncementsRead(tx: Tx, ids: string[]) {
  for (const id of ids) {
    const announcement = tx.get('announcements', id)
    if (!announcement.readBy.includes(tx.actor.id)) tx.update('announcements', id, { readBy: [...announcement.readBy, tx.actor.id] })
  }
}

export type ComplaintInput = Pick<NewRow<'complaints'>, 'buildingId' | 'apartmentId' | 'title' | 'description' | 'category' | 'priority'>

export function createComplaint(tx: Tx, input: ComplaintInput) {
  const complaint = tx.insert('complaints', { ...input, reporterId: tx.actor.id, reporterName: tx.actor.name, status: 'open' })
  tx.log('create', 'complaints', { id: complaint.id, name: complaint.title, buildingId: complaint.buildingId })
  return complaint
}

export function updateComplaint(tx: Tx, id: string, status: ComplaintStatus, resolution: string) {
  const before = tx.get('complaints', id)
  const closed = status === 'resolved' || status === 'rejected'
  if (closed && !resolution.trim()) throw new Error('Опишете решението или причината за отхвърляне.')
  const complaint = tx.update('complaints', id, {
    status, resolution: resolution.trim() || undefined, resolvedAt: closed ? before.resolvedAt ?? new Date().toISOString() : undefined,
  })
  tx.log('update', 'complaints', { id, name: complaint.title, buildingId: complaint.buildingId }, changes(before, complaint))
}

export function addDocument(tx: Tx, input: Omit<NewRow<'documents'>, 'uploadedBy'>) {
  const document = tx.insert('documents', { ...input, uploadedBy: tx.actor.name })
  tx.log('create', 'documents', { id: document.id, name: document.title, buildingId: document.buildingId })
  return document
}

export function deleteDocument(tx: Tx, id: string) {
  const document = tx.get('documents', id)
  tx.remove('documents', id)
  tx.log('delete', 'documents', { id, name: document.title, buildingId: document.buildingId })
}

// ─── Users ───────────────────────────────────────────────────────────────────

export function saveUser(tx: Tx, data: NewRow<'users'>, id?: string) {
  const email = data.email.trim().toLowerCase()
  if (tx.state.users.some((u) => u.email === email && u.id !== id)) throw new Error('Вече има потребител с този имейл.')
  if (data.role === 'owner' && !data.ownerId) throw new Error('Свържете потребителя със собственик.')
  if (data.role === 'resident' && !data.residentId) throw new Error('Свържете потребителя с живущ.')
  const before = id ? tx.get('users', id) : undefined
  const user = id ? tx.update('users', id, { ...data, email }) : tx.insert('users', { ...data, email })
  requireAdmin(tx.state.users)
  tx.log(before ? 'update' : 'create', 'users', user, before && changes(before, user))
  return user
}

const MAX_REQUESTS = 50

/** Someone signed up on their own. The administrator decides who they are. */
export function requestAccess(tx: Tx, data: { name: string; email: string; phone?: string; authId: string; role: 'owner' | 'resident'; apartment: string; emailConfirmed: boolean }) {
  const { role, apartment, emailConfirmed, ...person } = data
  const email = person.email.trim().toLowerCase()
  if (tx.state.users.some((u) => u.email === email)) throw new Error('Вече има потребител с този имейл.')
  if (tx.state.users.filter((u) => u.request).length >= MAX_REQUESTS) throw new Error('Има твърде много чакащи заявки. Обърнете се към администратора.')
  const user = tx.insert('users', { ...person, email, role, buildingIds: [], isActive: false, request: { role, apartment, emailConfirmed } })
  tx.log('create', 'users', user, { newValues: { request: 'заявка за достъп' } })
  return user
}

/** `newOwner` registers the person as an owner of the apartment, for when they are not in the list yet */
export function approveUser(tx: Tx, id: string, data: NewRow<'users'>, newOwner?: { apartmentId: string; share: number }) {
  if (!tx.get('users', id).request) throw new Error('Заявката вече е обработена.')
  if (newOwner && data.role !== 'owner') throw new Error('Само собственик може да получи дял от апартамент.')
  tx.update('users', id, { request: undefined })
  const ownerId = newOwner ? addOwner(tx, data, newOwner.apartmentId, newOwner.share).id : data.ownerId
  return saveUser(tx, { ...data, ownerId, isActive: true }, id)
}

export function rejectUser(tx: Tx, id: string) {
  const user = tx.get('users', id)
  if (!user.request) throw new Error('Заявката вече е обработена.')
  tx.remove('users', id)
  tx.log('delete', 'users', user, { oldValues: { request: 'отказана заявка' } })
}

export function setUserActive(tx: Tx, id: string, isActive: boolean) {
  if (tx.get('users', id).request) throw new Error('Първо одобрете заявката.')
  if (id === tx.actor.id) throw new Error('Не можете да деактивирате собствения си профил.')
  const user = tx.update('users', id, { isActive })
  requireAdmin(tx.state.users)
  tx.log('update', 'users', user, { newValues: { isActive } })
}

function requireAdmin(users: User[]) {
  if (!users.some((u) => u.role === 'system_admin' && u.isActive)) throw new Error('Трябва да остане поне един активен администратор.')
}

export function setEmails(tx: Tx, isOn: boolean) {
  const user = tx.update('users', tx.actor.id, { noEmails: isOn ? undefined : true })
  tx.log('update', 'users', user, { newValues: { emails: isOn } })
}

export function saveProfile(tx: Tx, data: { name: string; phone?: string }) {
  const before = tx.get('users', tx.actor.id)
  const user = tx.update('users', tx.actor.id, data)
  tx.log('update', 'users', user, changes(before, user))
}
