import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { AlertCircle, Building2, Eye, EyeOff } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { useAuth } from '../contexts/AuthContext'
import { ROLE } from '../lib/labels'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../types/auth'

export function Login() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string>()

  if (user) return <Navigate to="/" replace />

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(login(email, password))
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <Building2 className="h-9 w-9 text-primary" aria-hidden="true" />
            <span className="text-2xl font-semibold">SmartVhod</span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Управление на етажната собственост</p>
        </div>

        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <h1 className="mb-4 text-lg font-semibold">Вход</h1>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <p className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> {error}
                </p>
              )}
              <Input label="Имейл" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <div className="relative">
                <Input label="Парола" type={showPassword ? 'text' : 'password'} autoComplete="current-password" className="pr-11" value={password} onChange={(e) => setPassword(e.target.value)} required />
                <Button type="button" variant="ghost" size="icon" className="absolute bottom-0 right-0" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Скрий паролата' : 'Покажи паролата'}>
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              <Button type="submit" className="w-full">Влез</Button>
            </form>
          </CardContent>
        </Card>

        <section aria-labelledby="demo-title">
          <h2 id="demo-title" className="text-sm font-medium">Демо профили</h2>
          <p className="mb-3 text-sm text-muted-foreground">Изберете роля, за да влезете. Паролата на всички е {DEMO_PASSWORD}.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.role}
                type="button"
                onClick={() => setError(login(account.email, DEMO_PASSWORD))}
                className="rounded-md border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="block text-sm font-medium">{ROLE[account.role]}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{account.description}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
