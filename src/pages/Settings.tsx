import { useRef } from 'react'
import { Download, RotateCcw, Upload } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { PageHeader } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { toast } from '../components/ui/use-toast'
import { dataService } from '../lib/data-service'
import { downloadText } from '../lib/export'
import { today } from '../lib/utils'

export function Settings() {
  const confirm = useConfirm()
  const fileInput = useRef<HTMLInputElement>(null)

  const replaceData = (change: () => void, success: string) => {
    try {
      change()
      toast({ title: success, variant: 'success' })
    } catch (error) {
      const description = error instanceof SyntaxError ? 'Файлът не е валиден архив на SmartVhod.' : error instanceof Error ? error.message : undefined
      toast({ title: 'Действието не е изпълнено', description, variant: 'destructive' })
    }
  }
  const restore = async (file: File) => {
    if (await confirm({ title: 'Възстановяване от архив?', description: `Всички сегашни данни ще бъдат заменени с данните от „${file.name}“.`, confirmLabel: 'Възстанови', destructive: true }) === undefined) return
    const json = await file.text()
    replaceData(() => dataService.importJson(json), 'Данните са възстановени')
  }
  const reset = async () => {
    if (await confirm({ title: 'Връщане на демо данните?', description: 'Всичко, което сте въвели в този браузър, ще бъде изтрито. Направете архив, ако ще ви трябва.', confirmLabel: 'Изтрий и върни демо данните', destructive: true }) !== undefined) {
      replaceData(() => dataService.reset(), 'Демо данните са върнати')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Настройки" description="Това е прототип без сървър. Данните се пазят само в този браузър." />
      <Card>
        <CardHeader><CardTitle>Архив</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>Архивът съдържа всички данни, включително лични. Пазете файла на сигурно място.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => downloadText(dataService.exportJson(), `smartvhod-${today()}.json`)}><Download /> Изтегли архив</Button>
            <Button variant="outline" onClick={() => fileInput.current?.click()}><Upload /> Възстанови от архив</Button>
            <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" aria-label="Файл с архив" onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void restore(file)
            }} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Демо данни</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>Връща примерните сгради, хора и плащания.</p>
          <Button variant="destructive" onClick={reset}><RotateCcw /> Върни демо данните</Button>
        </CardContent>
      </Card>
    </div>
  )
}
