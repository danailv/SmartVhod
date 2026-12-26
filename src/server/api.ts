import { z } from 'zod'
import type { AppState, EntityKey, User } from '../types/entities'
import { addAutomaticCharges, addDocument, addMonthlyExpenses, approveUser, hasChargesDue, hasMonthlyExpensesDue, rejectUser, requestAccess, saveUser } from '../lib/operations'
import { canEdit } from '../lib/permissions'
import { scopeState } from '../lib/scope'
import { applyOperation, emptyState, parseState, Tx, type Actor } from '../lib/tx'
import { MailError, newMails, type Mail } from './mail'
import { accessRequest, documentInput, newOwner, OPERATIONS, password, userInput, type OperationName } from './registry'

type Json = Record<string, unknown>
export interface Snapshot { version: number; state: AppState }
export interface Changes {
  upserts: { kind: EntityKey; data: Json }[]
  removals: { kind: EntityKey; id: string }[]
  files: { id: string; content: string }[]
}

export interface Login {
  id: string
  email: string
  /** What the login says about the person. They can change it, so it proves nothing. */
  signUp?: unknown
  /** Google confirmed that this email belongs to them */
  google: boolean
  hasPassword: boolean
  /** How many ways of signing in Supabase has joined in this login */
  ways: number
}

/** What the API needs from Supabase. Tests use one that keeps everything in memory. */
export interface Backend {
  load(): Promise<Snapshot>
  /** False when someone else saved after `expected` was read */
  commit(expected: number, changes: Changes): Promise<boolean>
  readFile(documentId: string): Promise<string | undefined>
  /** The login behind the access token */
  identify(token: string): Promise<Login | undefined>
  countLogins(): Promise<number>
  createLogin(email: string, password: string): Promise<string>
  updateLogin(id: string, change: { email?: string; password?: string }): Promise<void>
  deleteLogin(id: string): Promise<void>
  checkPassword(email: string, password: string): Promise<boolean>
  /** Missing until an email service is set up */
  sendMails?(mails: Mail[]): Promise<void>
}

/** An error whose message is meant for the user */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const id = z.string().min(1).max(100)
const DATA_URL = /^data:[\w.+/-]{0,150}(;[\w.+-]{1,50}=[\w.+-]{1,50}){0,3}(;base64)?,/
const content = z.string().max(1_500_000).regex(DATA_URL)
const request = z.discriminatedUnion('action', [
  z.object({ action: z.literal('load'), signedIn: z.boolean().optional() }),
  z.object({ action: z.literal('requestAccess'), data: accessRequest }),
  z.object({ action: z.literal('call'), name: z.enum(Object.keys(OPERATIONS) as [OperationName, ...OperationName[]]), args: z.array(z.unknown()) }),
  z.object({ action: z.literal('uploadDocument'), data: documentInput, content }),
  z.object({ action: z.literal('readDocument'), id }),
  z.object({ action: z.literal('createUser'), data: userInput, password }),
  z.object({ action: z.literal('updateUser'), id, data: userInput }),
  z.object({ action: z.literal('approveUser'), id, data: userInput, newOwner: newOwner.optional() }),
  z.object({ action: z.literal('rejectUser'), id }),
  z.object({ action: z.literal('resetPassword'), id, password }),
  z.object({ action: z.literal('changePassword'), current: z.string().max(200).optional(), password }),
  z.object({ action: z.literal('testEmail') }),
  z.object({ action: z.literal('exportData') }),
  z.object({ action: z.literal('replaceData'), state: z.unknown() }),
])
export type ApiRequest = z.input<typeof request>

/** Whoever the history names for changes that no person made */
const SYSTEM: Actor = { id: 'system', name: 'Система', role: 'system_admin' }

const KINDS = Object.keys(emptyState()) as EntityKey[]
type Rows = Record<EntityKey, { id: string }[]>

function difference(before: AppState, after: AppState): Changes {
  const changes: Changes = { upserts: [], removals: [], files: [] }
  for (const kind of KINDS) {
    const old = new Map((before as unknown as Rows)[kind].map((row) => [row.id, row]))
    for (const row of (after as unknown as Rows)[kind]) {
      // Operations never change a row in place, so the same object means no change
      if (old.get(row.id) !== row) changes.upserts.push({ kind, data: row as unknown as Json })
      old.delete(row.id)
    }
    for (const removed of old.keys()) changes.removals.push({ kind, id: removed })
  }
  return changes
}

const REFERENCES: Record<string, EntityKey> = {
  buildingId: 'buildings', apartmentId: 'apartments', ownerId: 'owners', residentId: 'residents', feeTypeId: 'feeTypes',
  supplierId: 'suppliers', cashAccountId: 'cashAccounts', managerId: 'users', targetFundId: 'targetFunds', meetingId: 'meetings',
}

/** A record may only start pointing to something that exists */
function checkReferences(before: AppState, after: AppState, changes: Changes) {
  for (const { kind, data } of changes.upserts) {
    if (kind === 'auditLogs') continue
    const old = (before as unknown as Rows)[kind].find((row) => row.id === data.id) as Json | undefined
    for (const [field, target] of Object.entries(REFERENCES)) {
      const value = data[field]
      if (value === undefined || value === old?.[field]) continue
      if (!(after as unknown as Rows)[target].some((row) => row.id === value)) throw new ApiError(400, 'Записът сочи към нещо, което вече не съществува. Презаредете страницата.')
    }
  }
}

export async function handle(backend: Backend, token: string, body: unknown): Promise<Json> {
  const login = await backend.identify(token)
  if (!login) throw new ApiError(401, 'Влезте отново.')
  const parsed = request.safeParse(body)
  if (!parsed.success) throw invalid(parsed.error)
  const input = parsed.data

  let snapshot = await backend.load()
  if (snapshot.state.users.length === 0) snapshot = await createFirstAdmin(backend, login)

  const known = snapshot.state.users.find((u) => u.authId === login.id)
  if ((!known || known.request) && login.ways > 1) {
    // Supabase joins logins with the same email. Someone else may have signed up with this address and a password,
    // so before the approval only a login with one way in is trusted.
    await removeLogin(backend, login, snapshot)
    throw new ApiError(403, 'С този имейл вече имаше неодобрена заявка. Изтрихме я, за да е сигурно, че профилът е само ваш. Влезте отново с Google.')
  }
  if (!known) {
    const details = accessRequest.safeParse(input.action === 'requestAccess' ? input.data : login.signUp)
    if (details.success) snapshot = await addRequest(backend, login, details.data, snapshot)
    else if (input.action === 'load') return { version: snapshot.version, newcomer: { email: login.email, name: googleName.parse(login.signUp).name } }
  }

  const currentUser = (state: AppState): User => {
    const user = state.users.find((u) => u.authId === login.id)
    if (!user) throw new ApiError(403, 'Вашият профил още не е добавен към сградата. Обърнете се към администратора.')
    if (user.request) return user
    if (!user.isActive) throw new ApiError(403, 'Този профил е деактивиран. Обърнете се към администратора.')
    return user
  }
  const requireAdmin = () => {
    if (!canEdit(currentUser(snapshot.state).role, 'users')) throw new ApiError(403, 'Нямате право на това действие.')
  }

  /** Runs a change on the newest data. When someone else saves in between, it runs again on their result. */
  async function change<T>(operation: (tx: Tx, user: User) => T, { files, notify }: { files?: (value: T) => Changes['files']; notify?: boolean } = {}): Promise<T> {
    for (let attempt = 0; attempt < 8; attempt++) {
      if (attempt) {
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 60 * attempt))
        snapshot = await backend.load()
      }
      const user = currentUser(snapshot.state)
      const { state, value } = applyOperation(snapshot.state, user, (tx) => operation(tx, user))
      const changes = difference(snapshot.state, state)
      checkReferences(snapshot.state, state, changes)
      if (files) changes.files = files(value)
      if (!changes.upserts.length && !changes.removals.length) return value
      if (await backend.commit(snapshot.version, changes)) {
        if (notify) sendNews(backend, snapshot.state, state, user.id)
        snapshot = { version: snapshot.version + 1, state }
        return value
      }
    }
    throw new ApiError(409, 'В момента много хора записват едновременно. Опитайте отново.')
  }

  const reply = (value?: unknown): Json => {
    const user = currentUser(snapshot.state)
    // Until the administrator approves and the temporary password is changed, the data stays closed
    const state = user.request || user.mustChangePassword ? { ...emptyState(), users: [user] } : scopeState(snapshot.state, user)
    return { version: snapshot.version, userId: user.id, state, value, login: { google: login.google, hasPassword: login.hasPassword }, sendsEmails: !!backend.sendMails }
  }

  const user = currentUser(snapshot.state)
  if (user.request) {
    if (input.action !== 'load' && input.action !== 'requestAccess') throw new ApiError(403, 'Заявката ви още не е одобрена.')
    return reply()
  }
  // Nothing runs on its own here, so whoever comes first in a new month adds its expenses and fees
  if (hasMonthlyExpensesDue(snapshot.state) || hasChargesDue(snapshot.state)) {
    await change((tx) => {
      const system = new Tx(tx.state, SYSTEM)
      addMonthlyExpenses(system)
      addAutomaticCharges(system)
    }, { notify: true })
  }
  if (user.mustChangePassword && input.action !== 'load' && input.action !== 'changePassword') throw new ApiError(403, 'Първо сменете временната си парола.')

  switch (input.action) {
    case 'load':
      if (input.signedIn) await change((tx, me) => tx.log('login', 'session', me))
      return reply()

    case 'requestAccess':
      return reply()

    case 'call': {
      // One shape for all operations; each entry keeps its own types
      const operation = OPERATIONS[input.name] as unknown as {
        allowed: (user: User) => boolean
        args: z.ZodType<unknown[]>
        check?: (visible: AppState, args: unknown[]) => boolean
        run: (tx: Tx, ...args: unknown[]) => unknown
      }
      // JSON turns a missing argument into null
      const args = operation.args.safeParse(input.args.map((arg) => arg ?? undefined))
      if (!args.success) throw invalid(args.error)
      return reply(await change((tx, me) => {
        if (!operation.allowed(me)) throw new ApiError(403, 'Нямате право на това действие.')
        if (operation.check && !operation.check(scopeState(tx.state, me), args.data)) throw new ApiError(403, 'Нямате достъп до този запис.')
        return operation.run(tx, ...args.data)
      }, { notify: true }))
    }

    case 'uploadDocument':
      return reply(await change((tx, me) => {
        if (!canEdit(me.role, 'documents')) throw new ApiError(403, 'Нямате право на това действие.')
        return addDocument(tx, input.data)
      }, { files: (document) => [{ id: document.id, content: input.content }] }))

    case 'readDocument': {
      if (!scopeState(snapshot.state, user).documents.some((d) => d.id === input.id)) throw new ApiError(404, 'Документът не е намерен.')
      const file = await backend.readFile(input.id)
      if (file === undefined) throw new ApiError(404, 'Файлът липсва.')
      return { value: file }
    }

    case 'createUser': {
      requireAdmin()
      const save = (authId?: string) => (tx: Tx, me: User) => {
        if (!canEdit(me.role, 'users')) throw new ApiError(403, 'Нямате право на това действие.')
        return saveUser(tx, { ...input.data, buildingIds: tx.state.buildings.map((b) => b.id), isActive: true, authId, mustChangePassword: true })
      }
      // Try it first, so a mistake in the form does not leave a login behind
      applyOperation(snapshot.state, user, (tx) => save()(tx, user))
      const authId = await backend.createLogin(input.data.email, input.password)
      try {
        return reply(await change(save(authId)))
      } catch (error) {
        // Keep the login if the save did go through and only the answer was lost
        const saved = await backend.load()
        if (!saved.state.users.some((u) => u.authId === authId)) await backend.deleteLogin(authId)
        throw error
      }
    }

    case 'updateUser': {
      requireAdmin()
      const before = snapshot.state.users.find((u) => u.id === input.id)
      if (!before) throw new ApiError(404, 'Потребителят не е намерен.')
      if (before.id === user.id && input.data.role !== user.role) throw new ApiError(400, 'Не можете да смените собствената си роля.')
      const save = (tx: Tx) => {
        const current = tx.get('users', input.id)
        return saveUser(tx, { ...input.data, buildingIds: tx.state.buildings.map((b) => b.id), isActive: current.isActive }, input.id)
      }
      applyOperation(snapshot.state, user, save)
      const emailChanged = before.email !== input.data.email && before.authId !== undefined
      if (emailChanged) await backend.updateLogin(before.authId!, { email: input.data.email })
      try {
        return reply(await change((tx, me) => {
          if (!canEdit(me.role, 'users')) throw new ApiError(403, 'Нямате право на това действие.')
          return save(tx)
        }))
      } catch (error) {
        if (emailChanged) await backend.updateLogin(before.authId!, { email: before.email })
        throw error
      }
    }

    case 'approveUser': {
      requireAdmin()
      return reply(await change((tx, me) => {
        if (!canEdit(me.role, 'users')) throw new ApiError(403, 'Нямате право на това действие.')
        const { email } = tx.get('users', input.id)
        // The email is the login, so approving does not change it
        return approveUser(tx, input.id, { ...input.data, email, buildingIds: tx.state.buildings.map((b) => b.id), isActive: true }, input.newOwner)
      }))
    }

    case 'rejectUser': {
      requireAdmin()
      const target = snapshot.state.users.find((u) => u.id === input.id)
      if (!target?.request) throw new ApiError(400, 'Заявката вече е обработена.')
      await change((tx, me) => {
        if (!canEdit(me.role, 'users')) throw new ApiError(403, 'Нямате право на това действие.')
        rejectUser(tx, input.id)
      })
      if (target.authId) await backend.deleteLogin(target.authId)
      return reply()
    }

    case 'resetPassword': {
      requireAdmin()
      const target = snapshot.state.users.find((u) => u.id === input.id)
      if (!target?.authId) throw new ApiError(404, 'Потребителят не е намерен.')
      if (target.id === user.id) throw new ApiError(400, 'Сменете собствената си парола от „Профил“.')
      await change((tx) => {
        const changed = tx.update('users', target.id, { mustChangePassword: true })
        tx.log('update', 'users', changed, { newValues: { password: 'нова временна парола' } })
      })
      await backend.updateLogin(target.authId, { password: input.password })
      return reply()
    }

    case 'changePassword':
      // Google has already proved who they are, so they do not need the temporary password they were given
      if (!(user.mustChangePassword && login.google) && !(await backend.checkPassword(login.email, input.current ?? ''))) throw new ApiError(400, 'Сегашната парола е грешна.')
      if (input.current === undefined ? await backend.checkPassword(login.email, input.password) : input.current === input.password) throw new ApiError(400, 'Новата парола трябва да е различна.')
      await backend.updateLogin(login.id, { password: input.password })
      await change((tx, me) => {
        const changed = tx.update('users', me.id, { mustChangePassword: undefined })
        tx.log('update', 'users', changed, { newValues: { password: 'сменена' } })
      })
      return reply()

    case 'testEmail': {
      requireAdmin()
      if (!backend.sendMails) throw new ApiError(400, 'Имейлите още не са настроени в Supabase.')
      try {
        await backend.sendMails([{ to: user.email, subject: 'Пробен имейл от SmartVhod', text: 'Имейлите работят. Собствениците и живущите ще получават новите такси, обявления и покани за събрания.', path: 'settings' }])
      } catch (error) {
        console.error(error)
        // Only the administrator sees this, and they are the one who can fix it
        throw new ApiError(400, error instanceof MailError ? `Brevo не прие имейла: ${error.message}` : 'Няма връзка с Brevo. Опитайте отново.')
      }
      return reply()
    }

    case 'exportData':
      requireAdmin()
      return { value: snapshot.state }

    case 'replaceData': {
      requireAdmin()
      const next = parseState(input.state)
      if (next.buildings.length > 1) throw new ApiError(400, 'Архивът съдържа повече от една сграда.')
      const files: Changes['files'] = []
      const documents = (next.documents as (AppState['documents'][number] & { content?: unknown })[]).map(({ content: file, ...document }) => {
        if (typeof file === 'string' && DATA_URL.test(file)) files.push({ id: document.id, content: file })
        return document
      })
      await change((tx, me) => {
        if (!canEdit(me.role, 'users')) throw new ApiError(403, 'Нямате право на това действие.')
        const buildingIds = next.buildings.map((b) => b.id)
        // Logins belong to real people, so accounts always stay. The rest is replaced.
        const users = tx.state.users.map((u) => ({ ...u, buildingIds }))
        const known = new Set(users.map((u) => u.id))
        const history = new Set(tx.state.auditLogs.map((l) => l.id))
        Object.assign(tx.state, next, {
          users, documents,
          // The history of changes is never replaced
          auditLogs: [...next.auditLogs.filter((l) => !history.has(l.id)), ...tx.state.auditLogs],
          buildings: next.buildings.map((b) => (b.managerId && !known.has(b.managerId) ? { ...b, managerId: undefined } : b)),
        })
        tx.log('update', 'session', { id: me.id, name: 'Всички данни са заменени' })
      }, { files: () => files })
      return reply()
    }
  }
}

/** Sends the emails after the change is saved. The person does not wait for them, and a failure does not undo the change. */
function sendNews(backend: Backend, before: AppState, after: AppState, actorId: string) {
  const work = (async () => {
    const mails = backend.sendMails ? newMails(before, after, actorId) : []
    if (mails.length) await backend.sendMails!(mails)
  })().catch((error: unknown) => console.error(error))
  // Supabase stops the function after the answer, unless it is told to wait
  ;(globalThis as { EdgeRuntime?: { waitUntil(work: Promise<unknown>): void } }).EdgeRuntime?.waitUntil(work)
}

/** Whoever creates the project adds one login in the Supabase dashboard. That person becomes the administrator. */
async function createFirstAdmin(backend: Backend, login: { id: string; email: string }): Promise<Snapshot> {
  if (await backend.countLogins() !== 1) throw new ApiError(403, 'Администраторът още не е влизал. В Supabase трябва да има само един потребител при първото влизане.')
  const { version, state } = await backend.load()
  if (state.users.length === 0) {
    const next = applyOperation(state, SYSTEM, (tx) => saveUser(tx, {
      name: login.email.split('@')[0]!, email: login.email, role: 'system_admin', buildingIds: [], isActive: true, authId: login.id,
    })).state
    await backend.commit(version, difference(state, next))
  }
  return backend.load()
}

const googleName = z.object({ name: z.string().trim().max(200).catch('') }).catch({ name: '' })

/** Deletes a login that was never approved, together with its request. */
async function removeLogin(backend: Backend, login: Login, snapshot: Snapshot) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const user = snapshot.state.users.find((u) => u.authId === login.id)
    if (user && !user.request) throw new ApiError(409, 'Заявката току-що беше обработена. Опитайте отново.')
    const next = user && applyOperation(snapshot.state, user, (tx) => {
      tx.remove('users', user.id)
      tx.log('delete', 'users', user, { oldValues: { request: 'заменена с вход през Google' } })
    }).state
    if (!next || await backend.commit(snapshot.version, difference(snapshot.state, next))) return backend.deleteLogin(login.id)
    snapshot = await backend.load()
  }
  throw new ApiError(409, 'В момента много хора записват едновременно. Опитайте отново.')
}

/** Whoever signs up is put on the list for approval. */
async function addRequest(backend: Backend, login: Login, details: z.output<typeof accessRequest>, snapshot: Snapshot): Promise<Snapshot> {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (snapshot.state.users.some((u) => u.authId === login.id)) return snapshot
    const actor = { id: login.id, name: details.name, role: details.role }
    const next = applyOperation(snapshot.state, actor, (tx) => requestAccess(tx, { ...details, email: login.email, authId: login.id, emailConfirmed: login.google })).state
    if (await backend.commit(snapshot.version, difference(snapshot.state, next))) return { version: snapshot.version + 1, state: next }
    snapshot = await backend.load()
  }
  throw new ApiError(409, 'В момента много хора записват едновременно. Опитайте отново.')
}

function invalid(error: z.ZodError): ApiError {
  // Our own messages are in Bulgarian, the built-in ones are not
  const own = error.issues.find((issue) => /[а-я]/i.test(issue.message))?.message
  return new ApiError(400, own ?? `Невалидни данни: ${error.issues[0]?.path.join('.') || 'заявка'}.`)
}

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

export async function serve(backend: Backend, req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: HEADERS })
  const send = (status: number, body: Json) => new Response(JSON.stringify(body), { status, headers: HEADERS })
  try {
    if (req.method !== 'POST') return send(405, { error: 'Само POST.' })
    const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '') ?? ''
    let body: unknown
    try { body = await req.json() } catch { return send(400, { error: 'Невалидна заявка.' }) }
    return send(200, await handle(backend, token, body))
  } catch (error) {
    if (error instanceof ApiError) return send(error.status, { error: error.message })
    // The rules in operations.ts throw a plain Error with a message for the user. Anything else is a fault.
    if (error instanceof Error && error.constructor === Error) return send(422, { error: error.message })
    console.error(error)
    return send(500, { error: 'Сървърът не успя да изпълни заявката. Опитайте отново.' })
  }
}
