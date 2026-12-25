import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Plus } from 'lucide-react'
import { SendWaitingDialog, SentFees } from '../components/common/fees'
import { EmptyState, PageHeader } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useUser, useWaitingFees } from '../contexts/AuthContext'
import { REPEAT } from '../lib/labels'
import { describeRates, feeRepeat, feeRule, isFeeActive } from '../lib/operations'
import { assessmentTotals } from '../lib/selectors'
import { currentPeriod, formatCurrency, formatPeriod, sum } from '../lib/utils'

export function Fees() {
  const data = useData()
  const { canEdit } = useUser()
  const [isSending, setIsSending] = useState(false)
  const period = currentPeriod()
  const waiting = useWaitingFees()
  const ready = waiting.filter((fee) => !fee.problem)
  const rows = data.feeTypes
    .map((feeType) => {
      const rule = feeRule(data, feeType.id)
      const sent = data.assessments.find((a) => a.feeTypeId === feeType.id && a.period === period && a.status === 'published')
      return { feeType, rule, isActive: isFeeActive(feeType, rule), sent: sent && assessmentTotals(data, data.ledger, sent), problem: waiting.find((w) => w.feeType.id === feeType.id)?.problem }
    })
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.feeType.name.localeCompare(b.feeType.name))

  return (
    <div className="space-y-6">
      <PageHeader title="Такси" description="Добавете такса и я изпратете на всички апартаменти. Месечните се изпращат сами."
        actions={canEdit('fees') && <Button asChild><Link to="/fees/new"><Plus /> Нова такса</Link></Button>} />
      {ready.length > 0 && (
        <Card><CardContent className="flex flex-col gap-3 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:pt-6">
          <p className="flex items-start gap-3">
            <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span><span className="font-medium">Чакат изпращане за {formatPeriod(period)}</span><span className="block text-muted-foreground">{ready.map((f) => f.feeType.name).join(', ')}: общо {formatCurrency(sum(ready, (f) => f.total))}</span></span>
          </p>
          <Button className="shrink-0" onClick={() => setIsSending(true)}>Прегледай и изпрати</Button>
        </CardContent></Card>
      )}
      <Tabs defaultValue="fees">
        <TabsList><TabsTrigger value="fees">Такси</TabsTrigger><TabsTrigger value="sent">Изпратени по месеци</TabsTrigger></TabsList>
        <TabsContent value="fees">
          <Card>
            {rows.length === 0 ? <EmptyState title="Още няма такси." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Такса</TableHead><TableHead>Цена</TableHead><TableHead>Изпраща се</TableHead><TableHead>{formatPeriod(period)}</TableHead></TableRow></TableHeader>
                <TableBody>
                  {rows.map(({ feeType, rule, isActive, sent, problem }) => (
                    <TableRow key={feeType.id} className={isActive ? undefined : 'text-muted-foreground'}>
                      <TableCell>
                        <Link to={`/fees/${feeType.id}`} className="font-medium text-primary hover:underline">{feeType.name}</Link>
                        {!isActive && <Badge variant="secondary" className="ml-2">Спряна</Badge>}
                      </TableCell>
                      <TableCell>{rule ? describeRates(rule.calculationMethod, rule) : 'Няма цена'}</TableCell>
                      <TableCell>{REPEAT[feeRepeat(feeType, rule)]}</TableCell>
                      <TableCell>
                        {sent ? <>Платени {formatCurrency(sent.paid)}<span className="block text-xs text-muted-foreground">от {formatCurrency(sent.amount)}</span></>
                          : problem ? <span className="text-destructive">Не е изпратена: {problem}</span> : <span className="text-muted-foreground">Не е изпратена</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="sent"><SentFees /></TabsContent>
      </Tabs>
      {isSending && <SendWaitingDialog onClose={() => setIsSending(false)} />}
    </div>
  )
}
