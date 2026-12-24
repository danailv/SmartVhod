import { Loader2 } from 'lucide-react'

export const Spinner = () => (
  <div className="flex h-64 items-center justify-center" role="status" aria-label="Зареждане"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
)
