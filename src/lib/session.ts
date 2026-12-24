import { createClient } from '@supabase/supabase-js'
import type { ApiRequest } from '../server/api'
import type { AppState } from '../types/entities'

// Both values are public by design. Access is decided on the server.
const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://vnuhkaaqsjqrvfkjxixz.supabase.co'
const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_OZFS_QV9WJcPUBFBaxXvJw_KFCyydmm'
const EMAIL_OFF = 'Входът с имейл е изключен в настройките на Supabase.'
const REFRESH_MS = 15_000

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'smartvhod-session' } })

interface Loaded { version: number; userId: string; state: AppState }
export type Session =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'error'; message: string }
  | ({ status: 'ready' } & Loaded)

let session: Session = { status: 'loading' }
let loginId: string | undefined
const listeners = new Set<() => void>()

function publish(next: Session) {
  session = next
  listeners.forEach((listener) => listener())
}

export const getSession = () => session
export const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export class RequestError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Sends one request to the server. When the answer has new data, every open page updates. */
export async function request<T = unknown>(body: ApiRequest): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const access = data.session
  if (!access) throw new RequestError(401, 'Влезте отново.')
  let response: Response
  let result: Partial<Loaded> & { value?: T; error?: string; message?: string }
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${access.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    result = await response.json()
  } catch {
    const reading = body.action === 'load' || body.action === 'readDocument' || body.action === 'exportData'
    throw new RequestError(0, reading ? 'Няма връзка със сървъра.' : 'Връзката прекъсна. Проверете дали промяната е записана, преди да опитате пак.')
  }
  if (response.status === 404 && !result.error) throw new RequestError(404, 'Сървърната част още не е инсталирана.')
  if (!response.ok) throw new RequestError(response.status, result.error ?? 'Сървърът не успя да изпълни заявката.')
  // The user may have signed out, or a newer answer may have arrived first
  const isCurrent = access.user.id === loginId && (session.status !== 'ready' || (result.version ?? 0) >= session.version)
  if (result.state && result.userId && result.version !== undefined && isCurrent) {
    publish({ status: 'ready', version: result.version, userId: result.userId, state: result.state })
  }
  return result.value as T
}

export async function reload(signedIn = false) {
  try {
    await request({ action: 'load', signedIn })
  } catch (error) {
    const { status, message } = error as RequestError
    // The login was ended elsewhere, for example by a new password. Right after signing in it is a real problem.
    if (status === 401 && !signedIn) return signOut()
    // A lost connection keeps the page as it is. A closed account does not.
    if (session.status !== 'ready' || status === 401 || status === 403) publish({ status: 'error', message })
  }
}

let isSigningIn = false

/** Returns a message when it did not work */
export async function signIn(email: string, password: string): Promise<string | undefined> {
  isSigningIn = true
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  isSigningIn = false
  if (!error) return undefined
  if (error.code === 'email_provider_disabled') return EMAIL_OFF
  if (error.code === 'invalid_credentials') return 'Грешен имейл или парола.'
  if (error.status === 429) return 'Твърде много опити. Изчакайте малко и опитайте пак.'
  if (error.code === 'email_not_confirmed') return 'Имейлът не е потвърден. Обърнете се към администратора.'
  return 'Няма връзка със сървъра. Опитайте отново.'
}

export interface SignUp { name: string; phone?: string; role: 'owner' | 'resident'; apartment: string }

/** Creates the login. The server then puts the person on the administrator's list. Returns a message when it did not work. */
export async function signUp(email: string, password: string, details: SignUp): Promise<string | undefined> {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: details } })
  if (!error) return data.session ? undefined : 'Профилът не е активиран. Проверете имейла си или се обърнете към администратора.'
  if (error.code === 'user_already_exists' || error.code === 'email_exists') return 'Вече има профил с този имейл. Опитайте да влезете.'
  if (error.code === 'email_provider_disabled') return EMAIL_OFF
  if (error.code === 'signup_disabled') return 'Регистрацията е изключена. Обърнете се към администратора.'
  if (error.code === 'weak_password') return 'Паролата е твърде лесна. Изберете по-дълга.'
  if (error.code === 'email_address_invalid') return 'Този имейл не се приема. Проверете го.'
  if (error.status === 429) return 'Твърде много опити. Изчакайте малко и опитайте пак.'
  return 'Няма връзка със сървъра. Опитайте отново.'
}

/** Supabase ends every login when the password changes, so this one is started again with the new password. */
export async function changePassword(current: string, password: string) {
  const { data } = await supabase.auth.getUser()
  await request({ action: 'changePassword', current, password })
  if (data.user?.email) await supabase.auth.signInWithPassword({ email: data.user.email, password })
}

export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' })
}

supabase.auth.onAuthStateChange((_event, access) => {
  const next = access?.user.id
  if (next === loginId && session.status !== 'loading') return
  loginId = next
  if (!next) return publish({ status: 'signedOut' })
  const isNewLogin = isSigningIn
  publish({ status: 'loading' })
  // Supabase must finish this callback before it can answer other calls
  setTimeout(() => void reload(isNewLogin))
})

/** Asks only for the version, and loads the data when someone has changed it. */
async function refresh() {
  if (document.visibilityState !== 'visible' || session.status !== 'ready') return
  const { data } = await supabase.from('data_version').select('version').maybeSingle()
  if (data && session.status === 'ready' && data.version !== session.version) await reload()
}
setInterval(() => void refresh(), REFRESH_MS)
window.addEventListener('focus', () => void refresh())
