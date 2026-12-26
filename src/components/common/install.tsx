import { useState } from 'react'
import { Download, Smartphone, X } from 'lucide-react'
import { hideInstallHint, install, isApple, isInstalled, isPhone, useInstallHintHidden, useInstallOffer } from '../../lib/install'
import { Button } from '../ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'

const STEPS = {
  apple: ['Отворете SmartVhod в Safari.', 'Натиснете бутона за споделяне (квадрат със стрелка нагоре).', 'Изберете „Добавяне към Начален екран“ и потвърдете.'],
  android: ['Отворете SmartVhod в Chrome.', 'Натиснете трите точки горе вдясно.', 'Изберете „Добавяне към началния екран“ или „Инсталиране“ и потвърдете.'],
}

function Steps({ kind }: { kind: keyof typeof STEPS }) {
  return <ol className="list-decimal space-y-1 pl-5">{STEPS[kind].map((step) => <li key={step}>{step}</li>)}</ol>
}

/** Offered once on phones. After it is closed the instructions stay in the profile. */
export function InstallHint() {
  const offer = useInstallOffer()
  const isHidden = useInstallHintHidden()
  const [showSteps, setShowSteps] = useState(false)
  if (isHidden || !isPhone() || isInstalled()) return null
  return (
    <div className="mb-6 flex items-center gap-3 rounded-lg border bg-card p-3 text-sm">
      <Smartphone className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1">Сложете SmartVhod на началния екран.</p>
      <Button size="sm" onClick={() => (offer ? void install() : setShowSteps(true))}>{offer ? 'Инсталирай' : 'Как?'}</Button>
      <Button variant="ghost" size="icon" className="-mr-1 shrink-0" onClick={hideInstallHint} aria-label="Скрий"><X /></Button>
      {showSteps && (
        <Dialog open onOpenChange={setShowSteps}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>SmartVhod на телефона</DialogTitle><DialogDescription>Ще се отваря като обикновено приложение.</DialogDescription></DialogHeader>
            <div className="text-sm"><Steps kind={isApple() ? 'apple' : 'android'} /></div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

export function InstallCard() {
  const offer = useInstallOffer()
  if (isInstalled()) return null
  return (
    <Card>
      <CardHeader><CardTitle>Приложение на телефона</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p>Сложете SmartVhod на началния екран и ще се отваря като обикновено приложение.</p>
        {offer ? <Button onClick={() => void install()}><Download /> Инсталирай</Button> : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><p className="font-medium">Android</p><Steps kind="android" /></div>
            <div className="space-y-1.5"><p className="font-medium">iPhone и iPad</p><Steps kind="apple" /></div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
