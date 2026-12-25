import { useState } from 'react'
import { Calculator, Loader2 } from 'lucide-react'
import { useData, useUser } from '../../contexts/AuthContext'
import { calculateIdealParts } from '../../lib/operations'
import { run } from '../../lib/run'
import { byNumber, formatPercent } from '../../lib/utils'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Checkbox } from '../ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'

/** Calculates the ideal parts by area, for whoever may edit apartments */
export function IdealPartsButton({ size }: { size?: 'sm' }) {
  const data = useData()
  const { canEdit } = useUser()
  const [isOpen, setIsOpen] = useState(false)
  if (!canEdit('apartments') || data.apartments.length === 0) return null
  return (
    <>
      <Button variant="outline" size={size} onClick={() => setIsOpen(true)}><Calculator /> Изчисли идеалните части</Button>
      {isOpen && <IdealPartsDialog onClose={() => setIsOpen(false)} />}
    </>
  )
}

export function MissingIdealParts() {
  const data = useData()
  const { canEdit } = useUser()
  const missing = data.apartments.filter((a) => a.idealParts === undefined).length
  if (!canEdit('apartments') || missing === 0) return null
  return (
    <Card className="p-4 text-sm">
      <p className="font-medium">{missing === 1 ? 'Един апартамент е без идеални части.' : `${missing} апартамента са без идеални части.`}</p>
      <p className="mt-1 text-muted-foreground">Когато добавите всички апартаменти, натиснете „Изчисли идеалните части“. Нужни са за таксите по идеални части и за гласуването на събрания.</p>
    </Card>
  )
}

function IdealPartsDialog({ onClose }: { onClose: () => void }) {
  const data = useData()
  const buildingId = data.buildings[0]!.id
  const missing = data.apartments.filter((a) => a.idealParts === undefined).length
  const entered = data.apartments.length - missing
  const [all, setAll] = useState(missing === 0)
  const [isSaving, setIsSaving] = useState(false)

  let rows: ReturnType<typeof calculateIdealParts> = []
  let problem: string | undefined
  try {
    rows = calculateIdealParts(data, buildingId, all).sort((a, b) => byNumber(a.apartment, b.apartment))
  } catch (error) {
    problem = (error as Error).message
  }

  const save = async () => {
    setIsSaving(true)
    const result = await run('fillIdealParts', [buildingId, all], 'Идеалните части са записани')
    setIsSaving(false)
    if (result.ok) onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Изчисляване на идеалните части</DialogTitle>
          <DialogDescription>Изчисляват се според площта, така че общо да са 100%. Ако в нотариалния акт е записан друг процент, въведете него.</DialogDescription>
        </DialogHeader>
        {entered > 0 && (
          <label className="flex items-start gap-3 text-sm">
            <Checkbox className="mt-0.5" checked={all} disabled={isSaving || missing === 0} onCheckedChange={(checked) => setAll(checked === true)} />
            <span>Преизчисли и вече въведените ({entered})<span className="block text-muted-foreground">Сегашните им проценти ще бъдат заменени.</span></span>
          </label>
        )}
        {problem ? <p className="text-sm text-destructive">{problem}</p> : (
          <div className="max-h-[45dvh] overflow-y-auto rounded-md border [&_td]:px-2 [&_th]:px-2 sm:[&_td]:px-4 sm:[&_th]:px-4">
            <Table>
              <TableHeader><TableRow><TableHead>Апартамент</TableHead><TableHead className="text-right">Площ</TableHead>{all && entered > 0 && <TableHead className="text-right">Сега</TableHead>}<TableHead className="text-right">Ново</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map(({ apartment, idealParts }) => (
                  <TableRow key={apartment.id}>
                    <TableCell className="font-medium">{apartment.number}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{apartment.area} м²</TableCell>
                    {all && entered > 0 && <TableCell className="text-right tabular-nums text-muted-foreground">{formatPercent(apartment.idealParts, 4)}</TableCell>}
                    <TableCell className="text-right font-medium tabular-nums">{formatPercent(idealParts, 4)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Отказ</Button>
          <Button onClick={save} disabled={isSaving || !!problem}>{isSaving && <Loader2 className="animate-spin" />} Запиши</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
