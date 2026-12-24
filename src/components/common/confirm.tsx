import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { Button } from '../ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'
import { Textarea } from '../ui/textarea'

interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  destructive?: boolean
  /** Ask for a reason. The button stays disabled until there is one. */
  reasonLabel?: string
  reasonOptional?: boolean
}

/** Resolves to the reason ('' when none was asked for), or undefined when the user backs out. */
type Confirm = (options: ConfirmOptions) => Promise<string | undefined>

const ConfirmContext = createContext<Confirm | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const [reason, setReason] = useState('')
  const resolver = useRef<(value: string | undefined) => void>(undefined)

  const confirm: Confirm = (next) => {
    setReason('')
    setOptions(next)
    return new Promise((resolve) => { resolver.current = resolve })
  }
  const close = (value: string | undefined) => {
    resolver.current?.(value)
    setOptions(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <Dialog open onOpenChange={(open) => !open && close(undefined)}>
          <DialogContent role="alertdialog" className="max-w-md" aria-describedby={options.description ? undefined : ''}>
            <DialogHeader>
              <DialogTitle>{options.title}</DialogTitle>
              {options.description && <DialogDescription>{options.description}</DialogDescription>}
            </DialogHeader>
            {options.reasonLabel && <Textarea label={options.reasonLabel} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />}
            <DialogFooter>
              <Button variant="outline" onClick={() => close(undefined)}>Отказ</Button>
              <Button
                variant={options.destructive ? 'destructive' : 'default'}
                disabled={!!options.reasonLabel && !options.reasonOptional && !reason.trim()}
                onClick={() => close(reason.trim())}
              >
                {options.confirmLabel ?? 'Потвърди'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm must be used within a ConfirmProvider')
  return confirm
}
