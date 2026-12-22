import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { DEMO_ACCOUNTS, type UserRole } from '../types/auth'

export function Login() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [selectedRole, setSelectedRole] = useState<UserRole>('property_manager')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  // If already logged in, redirect
  if (user) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const result = await login(email, password)
      if (result.success) {
        setSuccess(true)
        setTimeout(() => navigate('/dashboard'), 500)
      } else {
        setError(result.error || 'Грешка при вход')
      }
    } catch {
      setError('Неочаквана грешка')
    } finally {
      setLoading(false)
    }
  }

  const handleDemoLogin = async (account: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(account.email)
    setPassword(account.password)
    setSelectedRole(account.role)
    setError('')
    setLoading(true)

    try {
      const result = await login(account.email, account.password)
      if (result.success) {
        setSuccess(true)
        setTimeout(() => navigate('/dashboard'), 500)
      } else {
        setError(result.error || 'Грешка при вход')
      }
    } catch {
      setError('Неочаквана грешка')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full">
      {/* Logo */}
      <div className="text-center mb-8">
        <Link to="/dashboard" className="inline-flex items-center gap-2" aria-label="SmartVhod - Начало">
          <Building2 className="h-12 w-12 text-primary" aria-hidden="true" />
          <span className="text-3xl font-bold text-foreground">SmartVhod</span>
        </Link>
        <p className="mt-4 text-muted-foreground">Умно управление на имоти</p>
      </div>

      {/* Login Form */}
      <Card className="w-full">
        <CardHeader className="text-center">
          <CardTitle>Вход в системата</CardTitle>
          <CardDescription>Въведете вашите данни за достъп</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-sm" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 bg-emerald-100 border border-emerald/20 text-emerald-600 rounded-lg text-sm" role="status">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Успешен вход! Пренасочване...</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Role Selector */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Роля</label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                aria-label="Изберете роля"
              >
                {DEMO_ACCOUNTS.map((account) => (
                  <option key={account.role} value={account.role}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-foreground mb-2">Имейл</label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@smartvhod.bg"
                disabled={loading}
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-foreground mb-2">Парола</label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={loading}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Скрий паролата' : 'Покажи паролата'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading} size="lg">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Вход...
                </>
              ) : (
                'Вход'
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
          <div className="text-center text-sm text-muted-foreground">
            Или влезте с демо акаунт:
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.role}
                variant="outline"
                size="sm"
                onClick={() => handleDemoLogin(account)}
                disabled={loading}
                className="h-auto py-2 text-xs"
              >
                {account.name}
              </Button>
            ))}
          </div>
        </CardFooter>
      </Card>

      {/* Demo credentials info */}
      <div className="mt-6 p-4 bg-muted/50 rounded-lg">
        <h4 className="font-medium text-sm text-foreground mb-2">Демо акаунти (парола: demo123)</h4>
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          {DEMO_ACCOUNTS.map((account) => (
            <div key={account.role} className="flex items-center gap-1">
              <Badge variant="outline" className="text-xs h-5 px-2">{account.name}</Badge>
              <span>{account.email}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}