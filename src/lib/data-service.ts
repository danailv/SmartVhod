import type { AppState, AuditAction, AuditEntity, EntityKey, NewRow, Row, User } from '../types/entities'
import { createSampleData } from './sample-data'
import { generateId } from './utils'

const STORAGE_KEY = 'smartvhod-data'
const VERSION_KEY = 'smartvhod-version'
/** Raise this when the stored shape changes. Older data is replaced with fresh demo data. */
const CURRENT_VERSION = 2

export type Actor = Pick<User, 'id' | 'name' | 'role'>
const SYSTEM: Actor = { id: 'system', name: 'Система', role: 'system_admin' }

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

export class DataService {
  private state: AppState
  private readonly listeners = new Set<() => void>()
  private readonly storage: Storage | undefined
  actor: Actor = SYSTEM

  constructor(storage?: Storage, initial?: AppState) {
    this.storage = storage
    this.state = initial ?? this.load() ?? createSampleData()
  }

  private load(): AppState | undefined {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY)
      if (!raw || Number(this.storage?.getItem(VERSION_KEY)) !== CURRENT_VERSION) return undefined
      return parseState(raw)
    } catch (error) {
      console.warn('Stored data could not be read, using demo data instead.', error)
      return undefined
    }
  }

  private commit(next: AppState): void {
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(next))
        this.storage.setItem(VERSION_KEY, String(CURRENT_VERSION))
      } catch {
        throw new Error('Паметта на браузъра е пълна и промяната не е запазена. Изтрийте големи документи и опитайте отново.')
      }
    }
    this.state = next
    this.listeners.forEach((listener) => listener())
  }

  getState = (): AppState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Runs an operation as one step: if it throws, no change is kept. */
  transact<T>(operation: (tx: Tx) => T, actor: Actor = this.actor): T {
    const draft = { ...this.state }
    const result = operation(new Tx(draft, actor))
    this.commit(draft)
    return result
  }

  reset(): void {
    this.commit(createSampleData())
  }

  exportJson(): string {
    return JSON.stringify(this.state)
  }

  importJson(json: string): void {
    this.commit(parseState(json))
  }

  /** Pick up changes made in another tab, so tabs do not overwrite each other. */
  reload(): void {
    const stored = this.load()
    if (!stored) return
    this.state = stored
    this.listeners.forEach((listener) => listener())
  }
}

function parseState(json: string): AppState {
  const value: unknown = JSON.parse(json)
  const keys = Object.keys(emptyState()) as EntityKey[]
  const valid = typeof value === 'object' && value !== null &&
    keys.every((key) => {
      const rows = (value as Record<string, unknown>)[key]
      return Array.isArray(rows) && rows.every((row) => typeof row?.id === 'string')
    })
  if (!valid) throw new Error('Файлът не е валиден архив на SmartVhod.')
  return Object.fromEntries(keys.map((key) => [key, (value as AppState)[key]])) as unknown as AppState
}

export function emptyState(): AppState {
  return {
    users: [], buildings: [], entrances: [], apartments: [], owners: [], ownerships: [], residents: [],
    feeTypes: [], feeRules: [], assessments: [], assessmentItems: [], payments: [], cashAccounts: [],
    transactions: [], expenses: [], suppliers: [], targetFunds: [], meetings: [], votes: [],
    announcements: [], complaints: [], documents: [], auditLogs: [],
  }
}

export const dataService = new DataService(typeof localStorage === 'undefined' ? undefined : localStorage)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) dataService.reload()
  })
}
