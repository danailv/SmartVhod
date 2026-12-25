import { ApiError, type Backend } from './api'
import { emptyState } from '../lib/tx'

/** A fault in Supabase itself. The details go to the function log, not to the user. */
class SupabaseError extends TypeError {}

export function supabaseBackend(url: string, key: string): Backend {
  // New secret keys go only in the apikey header. Old service_role keys are JWTs and need both.
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }
  const send = (method: string, path: string, body?: unknown, extra?: Record<string, string>) =>
    fetch(url + path, { method, headers: { ...headers, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) })
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await send(method, path, body)
    if (!response.ok) throw new SupabaseError(`${method} ${path}: ${response.status} ${await response.text()}`)
    return response.json()
  }
  const loginChange = async (method: string, path: string, body: unknown) => {
    const response = await send(method, path, body)
    const result = await response.json()
    if (response.ok) return result
    const code = result.error_code ?? result.code
    if (code === 'email_exists' || code === 'user_already_exists') throw new ApiError(400, 'Вече има профил с този имейл.')
    if (code === 'weak_password') throw new ApiError(400, 'Паролата е твърде лесна. Изберете по-дълга.')
    if (code === 'same_password') throw new ApiError(400, 'Новата парола трябва да е различна.')
    throw new SupabaseError(`${method} ${path}: ${response.status} ${JSON.stringify(result)}`)
  }

  return {
    load: async () => {
      const { version, rows } = await call('POST', '/rest/v1/rpc/load_state', {})
      return { version, state: { ...emptyState(), ...rows } }
    },
    commit: (expected, { upserts, removals, files }) => call('POST', '/rest/v1/rpc/commit_changes', { expected, upserts, removals, new_files: files }),
    readFile: async (id) => (await call('GET', `/rest/v1/files?select=content&document_id=eq.${encodeURIComponent(id)}`))[0]?.content,
    identify: async (token) => {
      if (!token) return undefined
      const response = await send('GET', '/auth/v1/user', undefined, { Authorization: `Bearer ${token}` })
      if (response.status === 401 || response.status === 403) return undefined
      if (!response.ok) throw new SupabaseError(`identify: ${response.status} ${await response.text()}`)
      const { id, email, user_metadata: signUp, identities } = await response.json()
      if (!id || !email) return undefined
      const ways = (identities ?? []) as { provider: string; identity_data?: { email?: string; email_verified?: boolean } }[]
      return {
        id, email, signUp, ways: ways.length,
        // The email of a login can be changed later, so it must be the one that Google confirmed
        google: ways.some((w) => w.provider === 'google' && w.identity_data?.email_verified === true && w.identity_data.email?.toLowerCase() === email.toLowerCase()),
        hasPassword: ways.some((w) => w.provider === 'email'),
      }
    },
    countLogins: async () => (await call('GET', '/auth/v1/admin/users?page=1&per_page=2')).users.length,
    createLogin: async (email, password) => (await loginChange('POST', '/auth/v1/admin/users', { email, password, email_confirm: true })).id,
    updateLogin: async (id, change) => { await loginChange('PUT', `/auth/v1/admin/users/${id}`, { ...change, ...(change.email ? { email_confirm: true } : {}) }) },
    deleteLogin: async (id) => { await call('DELETE', `/auth/v1/admin/users/${id}`) },
    checkPassword: async (email, password) => (await send('POST', '/auth/v1/token?grant_type=password', { email, password })).ok,
  }
}
