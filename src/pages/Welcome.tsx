import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PasswordForm } from '../components/common/password-form'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useAuth } from '../contexts/AuthContext'
import { request } from '../lib/session'
import { attempt } from '../lib/run'
import { BuildingForm } from './BuildingForm'
import { SignOut, WelcomeLayout } from './Login'

export function FirstPassword() {
  const { session } = useAuth()
  const google = session.status === 'ready' && session.login.google
  return (
    <WelcomeLayout>
      <Card><CardContent className="space-y-4 pt-4 sm:pt-6">
        <div><h1 className="text-lg font-semibold">Изберете своя парола</h1><p className="mt-1 text-sm text-muted-foreground">{google ? 'Профилът ви още има временна парола. Сменете я, за да продължите. И занапред можете да влизате с Google.' : 'Влезли сте с временна парола. Сменете я, за да продължите.'}</p></div>
        <PasswordForm currentLabel="Временна парола" askCurrent={!google} />
      </CardContent></Card>
      <div className="text-center"><SignOut /></div>
    </WelcomeLayout>
  )
}

/** The administrator's first visit, before there is a building */
export function Setup() {
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const loadSample = async () => {
    setIsLoading(true)
    const result = await attempt(async () => {
      const { createSampleData } = await import('../lib/sample-data')
      return request({ action: 'replaceData', state: createSampleData() })
    }, 'Примерните данни са заредени')
    if (result.ok) navigate('/')
    setIsLoading(false)
  }
  return (
    <WelcomeLayout wide>
      <BuildingForm />
      <Card><CardContent className="flex flex-col gap-3 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:pt-6">
        <p>Искате първо да разгледате? Заредете измислена сграда с апартаменти, хора и плащания. После можете да изтриете всичко от „Настройки“.</p>
        <Button variant="outline" className="shrink-0" disabled={isLoading} onClick={() => void loadSample()}>{isLoading ? 'Зареждане...' : 'Зареди примерни данни'}</Button>
      </CardContent></Card>
      <div className="text-center"><SignOut /></div>
    </WelcomeLayout>
  )
}
