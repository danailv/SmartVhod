import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pause, Pencil, Play, Send, Trash2 } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { SentFees } from '../components/common/fees'
import { DetailList, NotFoundCard, PageHeader } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { useData, useUser, useWaitingFees } from '../contexts/AuthContext'
import { CALCULATION, FEE_CATEGORY, REPEAT } from '../lib/labels'
import { describeRates, feeRepeat, feeRule, isFeeActive } from '../lib/operations'
import { run } from '../lib/run'
import { formatPeriod } from '../lib/utils'

export function FeeDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const data = useData()
  const { canEdit } = useUser()
  const problem = useWaitingFees().find((w) => w.feeType.id === id)?.problem
  const fee = data.feeTypes.find((f) => f.id === id)
  if (!fee) return <NotFoundCard back="/fees" title="Таксата не е намерена" />
  const rule = feeRule(data, id)
  const isActive = isFeeActive(fee, rule)
  const wasSent = data.assessments.some((a) => a.feeTypeId === id)

  const toggle = async () => {
    if (!isActive) return void run('setFeeActive', [id, true], 'Таксата отново е активна')
    const answer = await confirm({ title: `Да спре ли „${fee.name}“?`, description: 'Няма да се изпраща повече. Вече изпратените такси остават и трябва да се платят.', confirmLabel: 'Спри' })
    if (answer !== undefined) await run('setFeeActive', [id, false], 'Таксата е спряна')
  }
  const remove = async () => {
    const answer = await confirm({ title: `Изтриване на „${fee.name}“?`, description: 'Още не е изпращана, така че никой не дължи нищо по нея.', confirmLabel: 'Изтрий', destructive: true })
    if (answer !== undefined && (await run('deleteFee', [id], 'Таксата е изтрита')).ok) navigate('/fees')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={fee.name}
        description={fee.description}
        back="/fees"
        badge={isActive ? undefined : <Badge variant="secondary">Спряна</Badge>}
        actions={<>
          {canEdit('assessments') && isActive && <Button asChild><Link to={`/fees/${id}/send`}><Send /> Изпрати</Link></Button>}
          {canEdit('fees') && <>
            <Button variant="outline" asChild><Link to={`/fees/${id}/edit`}><Pencil /> Редакция</Link></Button>
            <Button variant="outline" onClick={() => void toggle()}>{isActive ? <><Pause /> Спри</> : <><Play /> Пусни</>}</Button>
            {!wasSent && <Button variant="outline" onClick={() => void remove()}><Trash2 /> Изтрий</Button>}
          </>}
        </>}
      />
      {problem && <Card><CardContent className="pt-4 text-sm text-destructive sm:pt-6">Таксата за този месец не е изпратена: {problem} Попълнете данните и натиснете „Изпрати“.</CardContent></Card>}
      <Card><CardContent className="pt-4 sm:pt-6"><DetailList items={[
        ['Цена', rule ? describeRates(rule.calculationMethod, rule) : 'Няма цена'], ['Как се плаща', CALCULATION[rule?.calculationMethod ?? fee.defaultCalculationMethod]],
        ['Изпраща се', REPEAT[feeRepeat(fee, rule)]], ['Следващо изпращане', isActive && rule?.nextPeriod ? formatPeriod(rule.nextPeriod) : ''],
        ['Вид', FEE_CATEGORY[fee.category]], ['Код', fee.code],
      ]} /></CardContent></Card>
      <h2 className="text-lg font-semibold">Изпратени</h2>
      <SentFees feeTypeId={id} />
    </div>
  )
}
