import { Link, useParams } from 'react-router-dom'
import { Ban, Download } from 'lucide-react'
import { useConfirm } from '../components/common/confirm'
import { DetailList, NotFoundCard, PageHeader, StatusBadge, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { CHARGE_STATE } from '../lib/labels'
import { run } from '../lib/run'
import { apartmentOwnerNames, assessmentTotals, chargeState } from '../lib/selectors'
import { byNumber, formatCurrency, formatDate, formatPeriod } from '../lib/utils'

export function AssessmentDetail() {
  const { id = '' } = useParams()
  const data = useData()
  const { canEdit } = useUser()
  const confirm = useConfirm()
  const assessment = data.assessments.find((a) => a.id === id)
  const totals = assessment && assessmentTotals(data, data.ledger, assessment)
  const rows = (totals?.items ?? [])
    .flatMap((item) => {
      const apartment = data.apartments.find((a) => a.id === item.apartmentId)
      return apartment ? [{ item, apartment, paid: data.ledger.paidByItem.get(item.id) ?? 0 }] : []
    })
    .sort((a, b) => byNumber(a.apartment, b.apartment))
  const page = usePagination(rows)
  if (!assessment || !totals) return <NotFoundCard back="/fees" title="Таксата не е намерена" />
  const name = data.feeTypes.find((f) => f.id === assessment.feeTypeId)?.name ?? 'Такса'

  const cancel = async () => {
    const reason = await confirm({ title: 'Анулиране на таксата за месеца?', description: 'Задълженията отпадат. Вече платеното остава като кредит на апартаментите и покрива други техни задължения.', reasonLabel: 'Причина', confirmLabel: 'Анулирай', destructive: true })
    if (reason !== undefined) await run('cancelAssessment', [id, reason], 'Таксата е анулирана')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={name}
        description={`${formatPeriod(assessment.period)}, ${data.buildings.find((b) => b.id === assessment.buildingId)?.name ?? ''}`}
        back={`/fees/${assessment.feeTypeId}`}
        badge={<StatusBadge status={CHARGE_STATE[totals.state]} />}
        actions={<>
          <Button variant="outline" onClick={() => downloadCsv(`taksa-${assessment.period}`, ['Апартамент', 'Собственик', 'Сума €', 'Платено €', 'Остава €'],
            rows.map((r) => [r.apartment.number, apartmentOwnerNames(data, r.apartment.id), r.item.amount / 100, r.paid / 100, (r.item.amount - r.paid) / 100]))}><Download /> Експорт</Button>
          {canEdit('assessments') && assessment.status !== 'cancelled' && <Button variant="outline" onClick={cancel}><Ban /> Анулирай</Button>}
        </>}
      />
      <Card><CardContent className="pt-4 sm:pt-6"><DetailList items={[
        ['Общо', formatCurrency(totals.amount)], ['Платено', formatCurrency(totals.paid)], ['Остава', formatCurrency(totals.due)],
        ['Платима до', formatDate(assessment.dueDate)], ['Изчисление', assessment.formula], ['Изпратена на', formatDate(assessment.createdAt)],
      ]} /></CardContent></Card>
      <Card>
        <Table>
          <TableHeader><TableRow><TableHead>Апартамент</TableHead><TableHead>Собственик</TableHead><TableHead className="text-right">Сума</TableHead><TableHead className="text-right">Платено</TableHead><TableHead>Статус</TableHead></TableRow></TableHeader>
          <TableBody>
            {page.rows.map(({ item, apartment, paid }) => (
              <TableRow key={item.id}>
                <TableCell><Link to={`/apartments/${apartment.id}`} className="font-medium text-primary hover:underline">{apartment.number}</Link></TableCell>
                <TableCell>{apartmentOwnerNames(data, apartment.id)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatCurrency(item.amount)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatCurrency(paid)}</TableCell>
                <TableCell><StatusBadge status={CHARGE_STATE[chargeState(assessment, item.amount, paid)]} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {page.pager}
      </Card>
    </div>
  )
}
