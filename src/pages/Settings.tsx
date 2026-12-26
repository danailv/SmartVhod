import { useRef, useState } from 'react'
import { Download, FlaskConical, Mail, Trash2, Upload } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { PageHeader } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useSendsEmails, useUser } from '../contexts/AuthContext'
import { downloadText } from '../lib/export'
import { attempt } from '../lib/run'
import { request } from '../lib/session'
import { emptyState } from '../lib/tx'
import { today } from '../lib/utils'

export function Settings() {
  const confirm = useConfirm()
  const fileInput = useRef<HTMLInputElement>(null)
  const [isBusy, setIsBusy] = useState(false)
  const { user } = useUser()
  const sendsEmails = useSendsEmails()

  const work = async (action: () => Promise<unknown>, success: string) => {
    setIsBusy(true)
    await attempt(action, success)
    setIsBusy(false)
  }
  const backUp = () => work(async () => downloadText(JSON.stringify(await request({ action: 'exportData' })), `smartvhod-${today()}.json`), 'Архивът е изтеглен')
  const restore = async (file: File) => {
    if (await confirm({ title: 'Възстановяване от архив?', description: `Данните на всички ще бъдат заменени с тези от „${file.name}“. Профилите и паролите остават.`, confirmLabel: 'Възстанови', destructive: true }) === undefined) return
    await work(async () => {
      let state: unknown
      try { state = JSON.parse(await file.text()) } catch { throw new Error('Файлът не е валиден архив на SmartVhod.') }
      await request({ action: 'replaceData', state })
    }, 'Данните са възстановени')
  }
  const loadSample = async () => {
    if (await confirm({ title: 'Зареждане на примерни данни?', description: 'Сградата, хората и плащанията ще бъдат заменени с измислени, за всички потребители. Първо изтеглете архив.', confirmLabel: 'Замени с примерни', destructive: true }) === undefined) return
    await work(async () => {
      const { createSampleData } = await import('../lib/sample-data')
      await request({ action: 'replaceData', state: createSampleData() })
    }, 'Примерните данни са заредени')
  }
  const clear = async () => {
    if (await confirm({ title: 'Изтриване на всички данни?', description: 'Сградата, апартаментите, хората, плащанията и документите ще бъдат изтрити за всички. Остават само профилите и одитният журнал. Първо изтеглете архив.', confirmLabel: 'Изтрий всичко', destructive: true }) === undefined) return
    await work(() => request({ action: 'replaceData', state: emptyState() }), 'Данните са изтрити')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Настройки" description="Действията тук засягат всички потребители." />
      <Card>
        <CardHeader><CardTitle>Архив</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>Архивът съдържа всички данни, включително лични. Пазете файла на сигурно място. Качените документи и паролите не влизат в него.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={isBusy} onClick={() => void backUp()}><Download /> Изтегли архив</Button>
            <Button variant="outline" disabled={isBusy} onClick={() => fileInput.current?.click()}><Upload /> Възстанови от архив</Button>
            <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" aria-label="Файл с архив" onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void restore(file)
            }} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Имейли</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          {sendsEmails ? <>
            <p>Включени са. Собствениците получават имейл за нова такса, а всички за новите обявления и покани за събрания, които са за тях. Всеки може да ги спре от „Профил“.</p>
            <Button variant="outline" disabled={isBusy} onClick={() => void work(() => request({ action: 'testEmail' }), `Изпратен е имейл до ${user.email}`)}><Mail /> Изпрати ми пробен имейл</Button>
          </> : <p>Още не са настроени и нищо не се изпраща. Нужни са безплатен профил в Brevo и две настройки в Supabase.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Започване отначало</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>Заредете примерни данни, за да изпробвате приложението, или изтрийте всичко, преди да въведете истинската сграда. Свържете отново профилите на собствениците и живущите след това.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={isBusy} onClick={() => void loadSample()}><FlaskConical /> Зареди примерни данни</Button>
            <Button variant="destructive" disabled={isBusy} onClick={() => void clear()}><Trash2 /> Изтрий всички данни</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
