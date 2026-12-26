import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as ops from '../lib/operations'
import { createSampleData } from '../lib/sample-data'
import { applyOperation, type Actor, type Tx } from '../lib/tx'
import { endOfPeriod, formatCurrency } from '../lib/utils'
import type { AppState, User } from '../types/entities'
import { brevo, newMails, type Mail } from './mail'

const manager: Actor = { id: 'u-manager', name: 'Домоуправител', role: 'property_manager' }
const base = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', isActive: true }
let state: AppState

beforeEach(() => {
  const sample = createSampleData()
  const buildingIds = sample.buildings.map((b) => b.id)
  const user = (id: string, role: User['role'], more: Partial<User> = {}): User => ({ ...base, id, role, name: id, email: `${id}@example.bg`, buildingIds, ...more })
  state = {
    ...sample,
    users: [
      user('u-manager', 'property_manager'), user('owner', 'owner', { ownerId: 'own-1' }), user('neighbour', 'owner', { ownerId: 'own-2' }), user('tenant', 'resident', { residentId: 'res-11' }),
      user('quiet', 'owner', { ownerId: 'own-1', noEmails: true }), user('closed', 'owner', { ownerId: 'own-1', isActive: false }), user('temporary', 'owner', { ownerId: 'own-1', mustChangePassword: true }),
      user('waiting', 'owner', { request: { role: 'owner', apartment: '1' } }), user('auditor', 'auditor'),
    ],
  }
})

/** The emails after a change */
function after(operation: (tx: Tx) => unknown): Mail[] {
  const next = applyOperation(state, manager, operation).state
  const mails = newMails(state, next, manager.id)
  state = next
  return mails
}
const receivers = (mails: Mail[]) => mails.map((m) => m.to.split('@')[0]).sort()
const announce = (targetRoles: User['role'][]) => (tx: Tx) =>
  ops.saveAnnouncement(tx, { buildingId: state.buildings[0]!.id, title: 'Спират водата', content: 'Утре <b>няма</b> вода', type: 'info', targetRoles, isPinned: false })

describe('emails', () => {
  it('tells owners about a new fee, each only about their own apartment', () => {
    const period = '2031-05'
    const mails = after((tx) => ops.generateAssessment(tx, { buildingId: state.buildings[0]!.id, feeTypeId: state.feeTypes[0]!.id, period, dueDate: endOfPeriod(period), split: { total: 320000, by: 'equal' } }))
    expect(receivers(mails)).toEqual(['neighbour', 'owner'])
    const mine = state.ownerships.filter((o) => o.ownerId === 'own-1' && !o.endDate).map((o) => state.apartments.find((a) => a.id === o.apartmentId)!.number)
    const { text, subject } = mails.find((m) => m.to.startsWith('owner'))!
    expect(text.match(/Ап\. ([^:]+):/g)).toEqual(mine.map((n) => `Ап. ${n}:`))
    expect(text).toContain(`${state.feeTypes[0]!.name}, май 2031`)
    expect(subject).toContain(formatCurrency(10000 * mine.length))
  })

  it('sends an announcement to those it is for, but not to its author', () => {
    expect(receivers(after(announce([])))).toEqual(['neighbour', 'owner', 'tenant'])
    expect(receivers(after(announce(['resident'])))).toEqual(['tenant'])
    const id = state.announcements.at(-1)!.id
    expect(after((tx) => ops.saveAnnouncement(tx, { ...state.announcements.at(-1)!, title: 'Поправено' }, id))).toEqual([])
  })

  it('writes the time in an invitation as it is in Bulgaria', () => {
    after((tx) => ops.saveMeeting(tx, {
      buildingId: state.buildings[0]!.id, title: 'Събрание', meetingType: 'ordinary', scheduledAt: '2031-01-15T17:00:00.000Z', location: 'Входът', quorumRule: { type: 'two_thirds' },
      agendaItems: [{ id: 'x', title: 'Ремонт', type: 'vote', majority: 'half_total' }],
    }))
    const meeting = state.meetings.at(-1)!
    const mails = after((tx) => ops.publishMeeting(tx, meeting.id))
    expect(receivers(mails)).toEqual(['neighbour', 'owner'])
    expect(mails[0]).toMatchObject({ subject: 'Покана: Събрание', path: `meetings/${meeting.id}` })
    expect(mails[0]!.text).toMatch(/Кога: .*15 януари 2031.*19:00/)
  })

  it('stays silent about everything else', () => {
    expect(after((tx) => ops.saveProfile(tx, { name: 'Ново име' }))).toEqual([])
  })
})

describe('brevo', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  const mail = (to: string): Mail => ({ to, subject: 'Тема <1>', text: 'Ред 1\n<script>', path: 'my-fees' })

  it('gives every person a separate message and escapes the text', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}', { status: 201 }))
    vi.stubGlobal('fetch', send)
    await brevo('key', 'from@example.bg')([mail('a@example.bg'), mail('b@example.bg')])
    expect(send).toHaveBeenCalledOnce()
    const body = JSON.parse(send.mock.calls[0]![1].body as string)
    expect(body.to).toBeUndefined()
    expect(body.messageVersions.map((v: { to: unknown }) => v.to)).toEqual([[{ email: 'a@example.bg' }], [{ email: 'b@example.bg' }]])
    expect(body.messageVersions[0].htmlContent).toContain('Ред 1<br>&lt;script&gt;')
    expect(body.messageVersions[0].textContent).toContain('SmartVhod/#/my-fees')
  })

  it('says why the service refused', async () => {
    vi.stubGlobal('fetch', async () => new Response('{"message":"Key not found"}', { status: 401 }))
    await expect(brevo('key', 'from@example.bg')([mail('a@example.bg')])).rejects.toThrow('401 {"message":"Key not found"}')
  })
})
