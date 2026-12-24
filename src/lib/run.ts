import { toast } from '../components/ui/use-toast'
import { dataService, type Tx } from './data-service'

export type Result<T> = { ok: true; value: T } | { ok: false }

/** Runs an operation and tells the user how it went. */
export function run<T>(operation: (tx: Tx) => T, success?: string): Result<T> {
  try {
    const value = dataService.transact(operation)
    if (success) toast({ title: success, variant: 'success' })
    return { ok: true, value }
  } catch (error) {
    toast({ title: 'Действието не е изпълнено', description: error instanceof Error ? error.message : undefined, variant: 'destructive' })
    return { ok: false }
  }
}
