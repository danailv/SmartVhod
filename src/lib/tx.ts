import type { AppState, AuditAction, AuditEntity, EntityKey, NewRow, Row, User } from '../types/entities'
import { generateId } from './utils'

export type Actor = Pick<User, 'id' | 'name' | 'role'>

/** A change in progress. Nothing is kept unless the whole operation succeeds. */
export class Tx {
  readonly state: AppState
  readonly actor: Actor

  constructor(state: AppState, actor: Actor) {
    this.state = state
    this.actor = actor
  }

  private set<K extends EntityKey>(key: K, rows: Row<K>[]) {
    ;(this.state as unknown as Record<EntityKey, unknown[]>)[key] = rows
  }

  private rows<K extends EntityKey>(key: K): Row<K>[] {
    return this.state[key] as Row<K>[]
  }

  find<K extends EntityKey>(key: K, id: string | undefined): Row<K> | undefined {
    return this.rows(key).find((row) => row.id === id)
  }

  get<K extends EntityKey>(key: K, id: string): Row<K> {
    const row = this.find(key, id)
    if (!row) throw new Error('Записът не е намерен. Възможно е вече да е изтрит.')
    return row
  }

  insert<K extends EntityKey>(key: K, data: NewRow<K>): Row<K> {
    const now = new Date().toISOString()
    const row = { ...data, id: generateId(), createdAt: now, updatedAt: now } as unknown as Row<K>
    this.set(key, [...this.rows(key), row])
    return row
  }

  update<K extends EntityKey>(key: K, id: string, patch: Partial<NewRow<K>>): Row<K> {
    const updated = { ...this.get(key, id), ...patch, updatedAt: new Date().toISOString() } as Row<K>
    this.set(key, this.rows(key).map((row) => (row.id === id ? updated : row)))
    return updated
  }

  remove<K extends EntityKey>(key: K, id: string): void {
    this.get(key, id)
    this.set(key, this.rows(key).filter((row) => row.id !== id))
  }

  log(
    action: AuditAction,
    entityType: AuditEntity,
    entity: { id: string; name: string; buildingId?: string },
    change?: { oldValues?: Record<string, unknown>; newValues?: Record<string, unknown> }
  ): void {
    this.insert('auditLogs', {
      userId: this.actor.id,
      userName: this.actor.name,
      userRole: this.actor.role,
      action,
      entityType,
      entityId: entity.id,
      entityName: entity.name,
      buildingId: entity.buildingId,
      ...change,
    })
  }
}

/** Runs an operation on a copy. If it throws, the given state is untouched. */
export function applyOperation<T>(state: AppState, actor: Actor, operation: (tx: Tx) => T): { state: AppState; value: T } {
  const draft = { ...state }
  const value = operation(new Tx(draft, actor))
  return { state: draft, value }
}

export function emptyState(): AppState {
  return {
    users: [], buildings: [], apartments: [], owners: [], ownerships: [], residents: [],
    feeTypes: [], feeRules: [], assessments: [], assessmentItems: [], payments: [], cashAccounts: [],
    transactions: [], expenses: [], recurringExpenses: [], suppliers: [], targetFunds: [], meetings: [], votes: [],
    announcements: [], complaints: [], documents: [], auditLogs: [],
  }
}

/** Accepts a backup file only when it has every list and every record has an id */
export function parseState(value: unknown): AppState {
  const keys = Object.keys(emptyState()) as EntityKey[]
  // Older backups have no monthly expenses
  const lists: Record<string, unknown> = { recurringExpenses: [], ...(value as object | null) }
  const valid = keys.every((key) => {
    const rows = lists[key]
    return Array.isArray(rows) && rows.every((row) => typeof row?.id === 'string')
  })
  if (!valid) throw new Error('Файлът не е валиден архив на SmartVhod.')
  return Object.fromEntries(keys.map((key) => [key, lists[key]])) as unknown as AppState
}
