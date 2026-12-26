import { chargeName } from '../lib/debts'
import { escapeHtml } from '../lib/export'
import { itemDue, getLedger } from '../lib/selectors'
import { scopeState } from '../lib/scope'
import type { AppState } from '../types/entities'
import { formatCurrency, formatDate, sum } from '../lib/utils'

export interface Mail {
  to: string
  subject: string
  text: string
  /** Page of the app that the button opens */
  path: string
}

const APP_URL = 'https://danailv.github.io/SmartVhod/'
const FOOTER = 'Получавате това писмо, защото имате профил в SmartVhod. Можете да спрете имейлите от „Профил“.'

// The server clock runs in UTC
const meetingTime = new Intl.DateTimeFormat('bg-BG', { timeZone: 'Europe/Sofia', dateStyle: 'full', timeStyle: 'short' })

/** What people should hear about after a change: fees they have to pay, announcements and invitations to meetings */
export function newMails(before: AppState, after: AppState, actorId: string): Mail[] {
  const added = <T extends { id: string }>(old: T[], rows: T[]) => {
    const known = new Set(old.map((row) => row.id))
    return new Set(rows.filter((row) => !known.has(row.id)).map((row) => row.id))
  }
  const items = added(before.assessmentItems, after.assessmentItems)
  const announcements = added(before.announcements, after.announcements)
  if (!items.size && !announcements.size) return []

  const ledger = getLedger(after)
  return after.users.flatMap((user) => {
    if (!user.isActive || user.request || user.mustChangePassword || user.noEmails) return []
    // Nobody can read in an email what the app would not show them
    const visible = scopeState(after, user)
    const mails: Mail[] = []

    const fees = user.role !== 'owner' ? [] : visible.assessmentItems.flatMap((item) => {
      const assessment = visible.assessments.find((a) => a.id === item.assessmentId)
      const due = itemDue(ledger, item)
      return items.has(item.id) && assessment?.status === 'published' && due > 0 ? [{ item, assessment, due }] : []
    })
    if (fees.length) {
      const total = formatCurrency(sum(fees, (f) => f.due))
      mails.push({
        to: user.email, path: 'my-fees',
        subject: fees.length === 1 ? `Нова такса: ${chargeName(visible, fees[0]!)}, ${total}` : `Нови такси за ${total}`,
        text: [
          ...fees.map((f) => `Ап. ${visible.apartments.find((a) => a.id === f.item.apartmentId)?.number}: ${chargeName(visible, f)}, ${formatCurrency(f.due)}, срок ${formatDate(f.assessment.dueDate)}`),
          ...(fees.length > 1 ? [`Общо: ${total}`] : []),
        ].join('\n'),
      })
    }

    for (const a of visible.announcements) {
      // Managers see every announcement, also those that are not meant for them
      if (!announcements.has(a.id) || user.id === actorId || (a.targetRoles.length && !a.targetRoles.includes(user.role))) continue
      const meeting = a.type === 'meeting' ? visible.meetings.find((m) => m.scheduledAt === a.expiresAt && a.title.endsWith(m.title)) : undefined
      mails.push({
        to: user.email, path: meeting ? `meetings/${meeting.id}` : 'announcements', subject: a.title,
        text: [...(meeting ? [`Кога: ${meetingTime.format(new Date(meeting.scheduledAt))}`, ''] : []), a.content].join('\n'),
      })
    }
    return mails
  })
}

const toText = (mail: Mail) => `${mail.text}\n\n${APP_URL}#/${mail.path}\n\n${FOOTER}`
const toHtml = (mail: Mail) => `<!doctype html><html lang="bg"><body style="margin:0;padding:24px;font:16px/1.5 system-ui,sans-serif;color:#0f172a">
<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(mail.subject)}</h1>
<p style="margin:0 0 24px;white-space:pre-line">${escapeHtml(mail.text).replace(/\n/g, '<br>')}</p>
<p style="margin:0 0 24px"><a href="${APP_URL}#/${mail.path}" style="background:#1e3a5f;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Отвори SmartVhod</a></p>
<p style="margin:0;font-size:13px;color:#5b6b80">${FOOTER}</p></body></html>`

/** The email service did not accept the messages. */
export class MailError extends TypeError {}

const PER_REQUEST = 500

/** Sends through Brevo, https://developers.brevo.com/reference/send-transac-email. Every person gets a message of their own. */
export function brevo(apiKey: string, from: string) {
  return async (mails: Mail[]): Promise<void> => {
    for (let i = 0; i < mails.length; i += PER_REQUEST) {
      const part = mails.slice(i, i + PER_REQUEST)
      const version = (mail: Mail) => ({ subject: mail.subject, htmlContent: toHtml(mail), textContent: toText(mail) })
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: from, name: 'SmartVhod' }, replyTo: { email: from },
          // Brevo needs one common message, which every version then replaces
          ...version(part[0]!),
          messageVersions: part.map((mail) => ({ to: [{ email: mail.to }], ...version(mail) })),
        }),
      })
      if (!response.ok) throw new MailError(`${response.status} ${(await response.text()).slice(0, 300)}`)
    }
  }
}
