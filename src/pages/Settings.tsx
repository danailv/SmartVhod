import { useState } from 'react'
import { Settings as SettingsIcon, Shield, Bell, Database } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { useData } from '@/contexts/DataContext'
import { useToast } from '@/components/ui/use-toast'

export function Settings() {
  const { reset } = useData()
  const { toast } = useToast()
  const [emailNotifs, setEmailNotifs] = useState(true)
  const [smsNotifs, setSmsNotifs] = useState(false)
  const [autoPenalty, setAutoPenalty] = useState(true)

  const handleReset = () => {
    if (window.confirm('Сигурни ли сте, че искате да възстановите първоначалните демо данни? Всички промени ще бъдат загубени.')) {
      reset()
      toast({ title: 'Данните са възстановени успешно' })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Настройки</h1>
        <p className="text-muted-foreground">Управление на системни настройки и конфигурация на платформата.</p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" /> Известия
            </CardTitle>
            <CardDescription>Управление на известията по имейл и SMS.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-notifs">Имейл известия за нови съобщения и такси</Label>
              <Switch id="email-notifs" checked={emailNotifs} onCheckedChange={setEmailNotifs} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="sms-notifs">SMS известия за спешни събития</Label>
              <Switch id="sms-notifs" checked={smsNotifs} onCheckedChange={setSmsNotifs} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" /> Финансови правила
            </CardTitle>
            <CardDescription>Автоматизиране на лихви и наказания за закъснение.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="auto-penalty">Автоматично начисляване на лихви при просрочие</Label>
              <Switch id="auto-penalty" checked={autoPenalty} onCheckedChange={setAutoPenalty} />
            </div>
          </CardContent>
        </Card>

        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <Database className="h-5 w-5" /> Управление на данните
            </CardTitle>
            <CardDescription>Възстановяване на началните демо данни в локалното хранилище.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={handleReset}>
              Възстанови фабрични демо данни
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
