import { z } from 'zod'
import type { AppState, User } from '../types/entities'
import {
  ACCOUNT_TYPE, ACQUISITION, ANNOUNCEMENT_TYPE, APARTMENT_STATUS, APARTMENT_TYPE, CALCULATION, COMPLAINT_CATEGORY, COMPLAINT_PRIORITY,
  COMPLAINT_STATUS, DISTRIBUTION, DOCUMENT_ACCESS, DOCUMENT_CATEGORY, EXPENSE_CATEGORY, FEE_CATEGORY, MAJORITY, MEETING_TYPE, PAYMENT_METHOD,
  QUORUM, RESIDENCY, ROLE, VOTE,
} from '../lib/labels'
import * as admin from '../lib/admin'
import * as ops from '../lib/operations'
import { canEdit, canView, type Section } from '../lib/permissions'
import type { Tx } from '../lib/tx'

// Everything a browser sends is checked here. Unknown fields are dropped, so nobody can slip in a status or an owner.

const keysOf = <K extends string>(labels: Record<K, unknown>) => z.enum(Object.keys(labels) as [K, ...K[]])

/**
 * JSON drops undefined fields. They are put back, so an update with an empty field clears it
 * instead of keeping the old value.
 */
const object = <T extends z.ZodRawShape>(shape: T) => {
  const empty = Object.fromEntries(Object.keys(shape).map((key) => [key, undefined]))
  return z.object(shape).transform((value) => ({ ...empty, ...value }) as typeof value)
}

const id = z.string().min(1).max(100)
const line = z.string().trim().max(300)
const required = line.min(1)
const long = z.string().trim().max(10_000)
const cents = z.number().int().min(0).max(1_000_000_000)
const day = z.iso.date()
const flag = z.boolean()
const optional = <T extends z.ZodType>(type: T) => type.optional()

const building = object({ name: required, address: required, city: required, postalCode: line, totalFloors: z.number().int().min(1).max(60), managerId: optional(id) })
const apartment = object({
  buildingId: id, number: required, floor: z.number().int().min(-5).max(60), area: z.number().positive().max(10_000),
  idealParts: optional(z.number().positive().max(100)), people: optional(z.number().int().min(0).max(100)), dogs: optional(z.number().int().min(0).max(20)), type: keysOf(APARTMENT_TYPE), status: keysOf(APARTMENT_STATUS),
})
const share = z.number().positive().max(100)
const owner = object({
  firstName: required, lastName: required, email: line, phone: required, address: optional(line), idNumber: optional(line), vatNumber: optional(line),
  isCompany: flag, companyName: optional(line),
})
const ownership = object({ id: optional(id), apartmentId: id, share, startDate: day, endDate: optional(day), acquisitionType: keysOf(ACQUISITION), documentNumber: optional(line) })
const resident = object({
  firstName: required, lastName: required, email: line, phone: required, residencyStatus: keysOf(RESIDENCY), apartmentId: optional(id),
  moveInDate: optional(day), moveOutDate: optional(day), emergencyContact: optional(line), emergencyPhone: optional(line),
})
const split = z.object({ total: cents, by: keysOf(DISTRIBUTION) })
const fee = object({
  name: required, description: optional(line), category: keysOf(FEE_CATEGORY), repeat: z.enum(['monthly', 'once', 'manual']), calculationMethod: keysOf(CALCULATION),
  split: optional(split), fixedAmount: cents, amountPerPerson: cents, amountPerDog: optional(cents), amountPerIdealPart: cents, amountPerSqm: cents,
})
const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
const month = object({ buildingId: id, period, dueDate: day, fees: z.array(z.object({ feeTypeId: id, total: cents })).min(1).max(100) })
const assessment = object({
  buildingId: id, feeTypeId: id, period, dueDate: day, split: optional(split),
})
const payment = object({
  apartmentId: id, payerName: required, amount: cents, paymentDate: day, paymentMethod: keysOf(PAYMENT_METHOD), reference: optional(line), cashAccountId: id,
  allocations: optional(z.array(z.object({ assessmentItemId: id, amount: cents })).max(1000)),
})
const paymentEdit = object({ payerName: required, amount: cents, paymentDate: day, paymentMethod: keysOf(PAYMENT_METHOD), reference: optional(line), cashAccountId: id })
const cashIncome = object({ cashAccountId: id, amount: cents, date: day, description: required })
const reason = z.string().trim().min(1, 'Въведете причина.').max(300)
const expense = object({
  buildingId: id, supplierId: optional(id), cashAccountId: id, amount: cents, vatAmount: cents, date: day, dueDate: optional(day),
  category: keysOf(EXPENSE_CATEGORY), description: required, invoiceNumber: optional(line),
})
const recurring = object({
  buildingId: id, supplierId: optional(id), cashAccountId: id, amount: cents, vatAmount: cents, category: keysOf(EXPENSE_CATEGORY), description: required,
  dueDay: optional(z.number().int().min(1).max(31)),
})
const supplier = object({ name: required, vatNumber: optional(line), phone: optional(line), email: optional(line), contactPerson: optional(line) })
const account = object({ buildingId: id, name: required, type: keysOf(ACCOUNT_TYPE), iban: optional(line), bankName: optional(line), initialBalance: cents, isActive: flag })
const transfer = object({ fromId: id, toId: id, amount: cents, description: optional(line) })
const fund = object({
  buildingId: id, name: required, description: optional(long), targetAmount: cents, initialAmount: cents, targetDate: optional(day), isActive: flag, cashAccountId: id,
})
const meeting = object({
  buildingId: id, title: required, description: optional(long), meetingType: keysOf(MEETING_TYPE), scheduledAt: z.iso.datetime(), location: required,
  quorumRule: z.object({ type: keysOf(QUORUM), customPercentage: optional(z.number().min(1).max(100)) }),
  agendaItems: z.array(z.object({ id, title: required, description: optional(long), type: z.enum(['info', 'vote']), majority: keysOf(MAJORITY) })).min(1).max(100),
})
const announcement = object({
  buildingId: id, title: required, content: long.min(1), type: keysOf(ANNOUNCEMENT_TYPE), targetRoles: z.array(keysOf(ROLE)), isPinned: flag, expiresAt: optional(z.iso.datetime()),
})
const complaint = object({ buildingId: id, apartmentId: optional(id), title: required, description: long.min(1), category: keysOf(COMPLAINT_CATEGORY), priority: keysOf(COMPLAINT_PRIORITY) })
export const documentInput = object({
  buildingId: id, title: required, description: optional(long), category: keysOf(DOCUMENT_CATEGORY), accessLevel: keysOf(DOCUMENT_ACCESS), fileName: required,
  fileSize: z.number().int().min(0).max(1024 * 1024),
})
export const userInput = object({ name: required, email: z.string().trim().toLowerCase().pipe(z.email()), phone: optional(line), role: keysOf(ROLE), ownerId: optional(id), residentId: optional(id) })
/** The apartment and the share of someone who becomes an owner with the approval */
export const newOwner = z.object({ apartmentId: id, share })
/** What someone fills in when signing up. Supabase keeps it with the login, so it is checked like any other input. */
export const accessRequest = object({ name: required, phone: optional(line), role: z.enum(['owner', 'resident']), apartment: line.trim().min(1) })
export const password = z.string().min(8, 'Паролата трябва да е поне 8 знака.').max(72, 'Паролата е твърде дълга.')

interface Entry<Args extends unknown[], Result> {
  allowed: (user: User) => boolean
  args: z.ZodType<Args>
  /** Extra check against what this user may see */
  check?: (visible: AppState, args: Args) => boolean
  run: (tx: Tx, ...args: Args) => Result
}
const entry = <Args extends unknown[], Result>(value: Entry<Args, Result>) => value
const editor = (section: Section) => (user: User) => canEdit(user.role, section)
const viewer = (section: Section) => (user: User) => canView(user.role, section)

/** The only operations a browser can ask for */
export const OPERATIONS = {
  saveBuilding: entry({
    allowed: editor('buildings'), args: z.tuple([building, optional(id)]),
    run: (tx, data, buildingId?: string) => {
      if (!buildingId && tx.state.buildings.length) throw new Error('Сградата вече е създадена. Редактирайте нея.')
      const saved = ops.saveBuilding(tx, data, buildingId)
      // There is one building, so everyone who works here works with it
      if (!buildingId) for (const user of tx.state.users) tx.update('users', user.id, { buildingIds: [saved.id] })
      return saved
    },
  }),
  saveApartment: entry({ allowed: editor('apartments'), args: z.tuple([apartment, z.array(z.object({ ownerId: id, share })).max(50), optional(id)]), run: ops.saveApartment }),
  deleteApartment: entry({ allowed: editor('apartments'), args: z.tuple([id]), run: ops.deleteApartment }),
  fillIdealParts: entry({ allowed: editor('apartments'), args: z.tuple([id, flag]), run: ops.fillIdealParts }),
  saveOwner: entry({ allowed: editor('owners'), args: z.tuple([owner, z.array(ownership).max(200), optional(id)]), run: ops.saveOwner }),
  deleteOwner: entry({ allowed: editor('owners'), args: z.tuple([id]), run: ops.deleteOwner }),
  saveResident: entry({ allowed: editor('residents'), args: z.tuple([resident, optional(id)]), run: ops.saveResident }),
  deleteResident: entry({ allowed: editor('residents'), args: z.tuple([id]), run: ops.deleteResident }),

  saveFee: entry({ allowed: editor('fees'), args: z.tuple([fee, optional(id), optional(z.object({ dueDate: day, total: cents }))]), run: ops.saveFee }),
  setFeeActive: entry({ allowed: editor('fees'), args: z.tuple([id, flag]), run: ops.setFeeActive }),
  deleteFee: entry({ allowed: editor('fees'), args: z.tuple([id]), run: ops.deleteFee }),
  markFeesSeen: entry({ allowed: viewer('myFees'), args: z.tuple([]), run: ops.markFeesSeen }),
  generateAssessment: entry({ allowed: editor('assessments'), args: z.tuple([assessment, optional(cents)]), run: ops.generateAssessment }),
  generateMonth: entry({ allowed: editor('assessments'), args: z.tuple([month]), run: ops.generateMonth }),
  cancelAssessment: entry({ allowed: editor('assessments'), args: z.tuple([id, long]), run: ops.cancelAssessment }),
  registerPayment: entry({ allowed: editor('payments'), args: z.tuple([payment]), run: ops.registerPayment }),
  stornoPayment: entry({ allowed: editor('payments'), args: z.tuple([id, long]), run: ops.stornoPayment }),
  saveExpense: entry({ allowed: editor('expenses'), args: z.tuple([expense, optional(id), optional(flag)]), run: ops.saveExpense }),
  payExpense: entry({ allowed: editor('expenses'), args: z.tuple([id]), run: (tx, expenseId) => ops.payExpense(tx, expenseId) }),
  payExpenses: entry({ allowed: editor('expenses'), args: z.tuple([z.array(id).min(1).max(1000), cents]), run: ops.payExpenses }),
  repeatExpense: entry({ allowed: editor('expenses'), args: z.tuple([id]), run: ops.repeatExpense }),
  saveRecurring: entry({ allowed: editor('expenses'), args: z.tuple([recurring, id]), run: ops.saveRecurring }),
  stopRecurring: entry({ allowed: editor('expenses'), args: z.tuple([id]), run: ops.stopRecurring }),
  cancelExpense: entry({ allowed: editor('expenses'), args: z.tuple([id, long]), run: ops.cancelExpense }),
  saveSupplier: entry({ allowed: editor('expenses'), args: z.tuple([supplier]), run: ops.saveSupplier }),
  saveAccount: entry({ allowed: editor('accounts'), args: z.tuple([account, optional(id)]), run: ops.saveAccount }),
  transfer: entry({ allowed: editor('accounts'), args: z.tuple([transfer]), run: ops.transfer }),
  reconcileAccount: entry({ allowed: editor('accounts'), args: z.tuple([id, cents, long]), run: ops.reconcileAccount }),
  saveFund: entry({ allowed: editor('funds'), args: z.tuple([fund, optional(id)]), run: ops.saveFund }),
  contributeToFund: entry({ allowed: editor('funds'), args: z.tuple([id, id, cents]), run: ops.contributeToFund }),

  saveMeeting: entry({ allowed: editor('meetings'), args: z.tuple([meeting, optional(id)]), run: ops.saveMeeting }),
  publishMeeting: entry({ allowed: editor('meetings'), args: z.tuple([id]), run: ops.publishMeeting }),
  startMeeting: entry({ allowed: editor('meetings'), args: z.tuple([id]), run: ops.startMeeting }),
  cancelMeeting: entry({ allowed: editor('meetings'), args: z.tuple([id]), run: ops.cancelMeeting }),
  setAttendance: entry({ allowed: editor('meetings'), args: z.tuple([id, id, flag, optional(line)]), run: ops.setAttendance }),
  completeMeeting: entry({ allowed: editor('meetings'), args: z.tuple([id, long]), run: ops.completeMeeting }),
  toggleDecision: entry({ allowed: editor('meetings'), args: z.tuple([id, id]), run: ops.toggleDecision }),
  castVote: entry({ allowed: (user) => canEdit(user.role, 'voting') || canEdit(user.role, 'meetings'), args: z.tuple([id, id, id, keysOf(VOTE)]), run: ops.castVote }),

  saveAnnouncement: entry({ allowed: editor('announcements'), args: z.tuple([announcement, optional(id)]), run: ops.saveAnnouncement }),
  deleteAnnouncement: entry({ allowed: editor('announcements'), args: z.tuple([id]), run: ops.deleteAnnouncement }),
  markAnnouncementsRead: entry({
    allowed: viewer('announcements'), args: z.tuple([z.array(id).max(1000)]), run: ops.markAnnouncementsRead,
    check: (visible, [ids]) => ids.every((x) => visible.announcements.some((a) => a.id === x)),
  }),
  createComplaint: entry({
    allowed: viewer('complaints'), args: z.tuple([complaint]), run: ops.createComplaint,
    check: (visible, [data]) => !data.apartmentId || visible.apartments.some((a) => a.id === data.apartmentId),
  }),
  updateComplaint: entry({ allowed: editor('complaints'), args: z.tuple([id, keysOf(COMPLAINT_STATUS), long]), run: ops.updateComplaint }),
  deleteDocument: entry({ allowed: editor('documents'), args: z.tuple([id]), run: ops.deleteDocument }),

  // The admin panel. Each of these leaves a line in the audit log.
  deleteForever: entry({ allowed: editor('users'), args: z.tuple([z.enum(admin.DELETABLE), z.array(id).min(1).max(1000), reason]), run: admin.deleteForever }),
  editPayment: entry({ allowed: editor('users'), args: z.tuple([id, paymentEdit, reason]), run: admin.editPayment }),
  registerCash: entry({ allowed: editor('users'), args: z.tuple([cashIncome]), run: admin.registerCash }),
  clearOldHistory: entry({ allowed: editor('users'), args: z.tuple([]), run: admin.clearOldHistory }),
  repairData: entry({ allowed: editor('users'), args: z.tuple([]), run: admin.repairData }),

  setUserActive: entry({ allowed: editor('users'), args: z.tuple([id, flag]), run: ops.setUserActive }),
  setEmails: entry({ allowed: () => true, args: z.tuple([flag]), run: ops.setEmails }),
  saveProfile: entry({ allowed: () => true, args: z.tuple([object({ name: required, phone: optional(line) })]), run: ops.saveProfile }),
}

export type OperationName = keyof typeof OPERATIONS
type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest] ? Rest : never
export type OperationArgs<K extends OperationName> = Tail<Parameters<(typeof OPERATIONS)[K]['run']>>
export type OperationResult<K extends OperationName> = ReturnType<(typeof OPERATIONS)[K]['run']>
