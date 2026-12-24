import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AlertCircle, Building2, Clock, Eye, EyeOff, LogOut } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { useAuth } from '../contexts/AuthContext'
import { reload, signIn, signOut } from '../lib/session'

/** The logo and one card. Used by every screen outside the menu. */
export function WelcomeLayout({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className={wide ? 'w-full max-w-3xl space-y-6' : 'w-full max-w-md space-y-6'}>
        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <Building2 className="h-9 w-9 text-primary" aria-hidden="true" />
            <span className="text-2xl font-semibold">SmartVhod</span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Управление на етажната собственост</p>
        </div>
        {children}
      </div>
    </main>
  )
}

export const SignOut = () => <Button variant="ghost" onClick={() => void signOut()}><LogOut /> Изход</Button>

/** Signed up, waiting for the administrator. The page opens by itself after the approval. */
export function WaitingForApproval({ name }: { name: string }) {
  return (
    <WelcomeLayout>
      <Card><CardContent className="space-y-4 pt-4 text-center sm:pt-6">
        <Clock className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
        <h1 className="text-lg font-semibold">Заявката ви е изпратена</h1>
        <p className="text-sm text-muted-foreground">{name}, администраторът трябва да потвърди кой сте. След това влизате със същия имейл и парола.</p>
        <div className="flex justify-center gap-2"><Button variant="outline" onClick={() => void reload()}>Провери отново</Button><SignOut /></div>
      </CardContent></Card>
    </WelcomeLayout>
  )
}

/** Signed in, but there is nothing to show */
export function AccountProblem({ message }: { message: string }) {
  return (
    <WelcomeLayout>
      <Card><CardContent className="space-y-4 pt-4 text-center text-sm sm:pt-6">
        <p role="alert">{message}</p>
        <div className="flex justify-center gap-2"><Button variant="outline" onClick={() => void reload()}>Опитай отново</Button><SignOut /></div>
      </CardContent></Card>
    </WelcomeLayout>
  )
}

export function Login() {
  const { session } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string>()
  const [isSending, setIsSending] = useState(false)

  if (session.status === 'ready' || session.status === 'error') return <Navigate to="/" replace />

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSending(true)
    setError(await signIn(email, password))
    setIsSending(false)
  }

  return (
    <WelcomeLayout>
      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <h1 className="mb-4 text-lg font-semibold">Вход</h1>
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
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
            <Button type="submit" className="w-full" disabled={isSending || session.status === 'loading'}>{isSending || session.status === 'loading' ? 'Влизане...' : 'Влез'}</Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-2 text-center text-sm text-muted-foreground">
        <p>Нямате профил? <Link to="/signup" className="font-medium text-primary underline-offset-4 hover:underline">Регистрирайте се</Link></p>
        <p>Ако сте забравили паролата си, обърнете се към администратора на сградата.</p>
      </div>
    </WelcomeLayout>
  )
}
