import { toast } from '../components/ui/use-toast'
import type { OperationArgs, OperationName, OperationResult } from '../server/registry'
import { request } from './session'

export type Result<T> = { ok: true; value: T } | { ok: false }

/** Waits for the server and tells the user how it went. */
export async function attempt<T>(action: () => Promise<T>, success?: string): Promise<Result<T>> {
  try {
    const value = await action()
    if (success) toast({ title: success, variant: 'success' })
    return { ok: true, value }
  } catch (error) {
    toast({ title: 'Действието не е изпълнено', description: error instanceof Error ? error.message : undefined, variant: 'destructive' })
    return { ok: false }
  }
}

const running = new Set<string>()

/** Runs one of the operations in src/server/registry.ts on the server. */
export async function run<K extends OperationName>(name: K, args: OperationArgs<K>, success?: string): Promise<Result<OperationResult<K>>> {
  // A second click while the first is still being saved must not repeat it
  const key = JSON.stringify([name, args])
  if (running.has(key)) return { ok: false }
  running.add(key)
  try {
    return await attempt(() => request<OperationResult<K>>({ action: 'call', name, args }), success)
  } finally {
    running.delete(key)
  }
}
