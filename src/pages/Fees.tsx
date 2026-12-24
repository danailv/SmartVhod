import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { useConfirm } from '../components/common/confirm'
import { useBuildingOptions } from '../components/common/filters'
import { FormCheckbox, FormDialog, FormInput, FormSelect } from '../components/common/form'
import { EmptyState, PageHeader } from '../components/common/page'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { useData, useUser } from '../contexts/AuthContext'
import { CALCULATION, FEE_CATEGORY, optionsOf } from '../lib/labels'
import { deleteFeeRule, deleteFeeType, describeRates, saveFeeRule } from '../lib/operations'
import { run } from '../lib/run'
import { choice, euros, optionalMoney } from '../lib/validation'
import type { FeeRule, FeeType } from '../types/entities'

const Active = ({ value }: { value: boolean }) => <Badge variant={value ? 'success' : 'secondary'}>{value ? 'Активна' : 'Неактивна'}</Badge>

export function Fees() {
  const { feeTypes, feeRules, buildings } = useData()
  const { canEdit } = useUser()
  const editable = canEdit('fees')
  const confirm = useConfirm()
  const [editing, setEditing] = useState<FeeRule | 'new'>()

  const removeType = async (fee: FeeType) => {
    const answer = await confirm({ title: `Изтриване на „${fee.name}“?`, description: 'Правилата към тази такса също ще бъдат изтрити.', confirmLabel: 'Изтрий', destructive: true })
    if (answer !== undefined) run((tx) => deleteFeeType(tx, fee.id), 'Таксата е изтрита')
  }
  const removeRule = async (rule: FeeRule) => {
    const answer = await confirm({ title: 'Изтриване на правилото?', description: 'Вече направените начисления няма да се променят.', confirmLabel: 'Изтрий', destructive: true })
    if (answer !== undefined) run((tx) => deleteFeeRule(tx, rule.id), 'Правилото е изтрито')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Такси и правила" description="Правилото определя колко плаща всеки апартамент по дадена такса." />
      <Tabs defaultValue="rules">
        <TabsList><TabsTrigger value="rules">Правила по сгради</TabsTrigger><TabsTrigger value="types">Видове такси</TabsTrigger></TabsList>
        <TabsContent value="rules" className="space-y-3">
          {editable && <Button size="sm" onClick={() => setEditing('new')}><Plus /> Ново правило</Button>}
          <Card>
            {feeRules.length === 0 ? <EmptyState title="Още няма правила." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Такса</TableHead><TableHead>Сграда</TableHead><TableHead>Изчисление</TableHead><TableHead>Статус</TableHead>{editable && <TableHead><span className="sr-only">Действия</span></TableHead>}</TableRow></TableHeader>
                <TableBody>
                  {feeRules.map((rule) => {
                    const name = feeTypes.find((f) => f.id === rule.feeTypeId)?.name ?? '—'
                    return (
                      <TableRow key={rule.id}>
                        <TableCell className="font-medium">{name}</TableCell>
                        <TableCell>{buildings.find((b) => b.id === rule.buildingId)?.name}</TableCell>
                        <TableCell>{CALCULATION[rule.calculationMethod]}<span className="block text-xs text-muted-foreground">{describeRates(rule.calculationMethod, rule)}</span></TableCell>
                        <TableCell><Active value={rule.isActive} /></TableCell>
                        {editable && (
                          <TableCell className="whitespace-nowrap text-right">
                            <Button variant="ghost" size="icon" onClick={() => setEditing(rule)} aria-label={`Редакция на правилото за ${name}`}><Pencil /></Button>
                            <Button variant="ghost" size="icon" onClick={() => removeRule(rule)} aria-label={`Изтрий правилото за ${name}`}><Trash2 /></Button>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="types" className="space-y-3">
          {editable && <Button size="sm" asChild><Link to="/fees/new"><Plus /> Нова такса</Link></Button>}
          <Card>
            {feeTypes.length === 0 ? <EmptyState title="Още няма такси." /> : (
              <Table>
                <TableHeader><TableRow><TableHead>Код</TableHead><TableHead>Име</TableHead><TableHead>Вид</TableHead><TableHead>Статус</TableHead>{editable && <TableHead><span className="sr-only">Действия</span></TableHead>}</TableRow></TableHeader>
                <TableBody>
                  {feeTypes.map((fee) => (
                    <TableRow key={fee.id}>
                      <TableCell className="font-mono text-xs">{fee.code}</TableCell>
                      <TableCell className="font-medium">{fee.name}{fee.description && <span className="block text-xs font-normal text-muted-foreground">{fee.description}</span>}</TableCell>
                      <TableCell>{FEE_CATEGORY[fee.category]}</TableCell>
                      <TableCell><Active value={fee.isActive} /></TableCell>
                      {editable && (
                        <TableCell className="whitespace-nowrap text-right">
                          <Button variant="ghost" size="icon" asChild><Link to={`/fees/${fee.id}/edit`} aria-label={`Редакция на ${fee.name}`}><Pencil /></Link></Button>
                          <Button variant="ghost" size="icon" onClick={() => removeType(fee)} aria-label={`Изтрий ${fee.name}`}><Trash2 /></Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
      {editing && <RuleDialog rule={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

const ruleSchema = z.object({
  buildingId: choice('Изберете сграда'),
  feeTypeId: choice('Изберете такса'),
  calculationMethod: z.enum(['fixed', 'per_person', 'ideal_parts', 'area', 'hybrid']),
  fixedAmount: optionalMoney,
  amountPerPerson: optionalMoney,
  amountPerIdealPart: optionalMoney,
  amountPerSqm: optionalMoney,
  isActive: z.boolean(),
})

function RuleDialog({ rule, onClose }: { rule?: FeeRule; onClose: () => void }) {
  const { feeTypes } = useData()
  const buildingOptions = useBuildingOptions()
  const form = useForm({
    resolver: zodResolver(ruleSchema),
    defaultValues: {
      buildingId: rule?.buildingId ?? (buildingOptions.length === 1 ? buildingOptions[0]!.value : ''), feeTypeId: rule?.feeTypeId ?? '',
      calculationMethod: rule?.calculationMethod ?? 'ideal_parts', isActive: rule?.isActive ?? true,
      fixedAmount: euros(rule?.fixedAmount ?? 0), amountPerPerson: euros(rule?.amountPerPerson ?? 0),
      amountPerIdealPart: euros(rule?.amountPerIdealPart ?? 0), amountPerSqm: euros(rule?.amountPerSqm ?? 0),
    },
  })
  const method = useWatch({ control: form.control, name: 'calculationMethod' })
  const uses = (value: string) => method === value || method === 'hybrid'

  return (
    <FormDialog
      form={form}
      title={rule ? 'Редакция на правило' : 'Ново правило'}
      onClose={onClose}
      onSubmit={(values) => { if (run((tx) => saveFeeRule(tx, values, rule?.id), 'Правилото е записано').ok) onClose() }}
    >
      <FormSelect name="buildingId" label="Сграда" options={buildingOptions} />
      <FormSelect name="feeTypeId" label="Такса" options={feeTypes.filter((f) => f.isActive || f.id === rule?.feeTypeId).map((f) => ({ value: f.id, label: f.name }))}
        onChange={(id) => { const fee = feeTypes.find((f) => f.id === id); if (fee && !rule) form.setValue('calculationMethod', fee.defaultCalculationMethod) }} />
      <FormSelect name="calculationMethod" label="Изчисление" options={optionsOf(CALCULATION)} />
      {uses('fixed') && <FormInput name="fixedAmount" label="Сума на апартамент (€)" type="number" step="0.01" min={0} />}
      {uses('per_person') && <FormInput name="amountPerPerson" label="Сума на живущ (€)" type="number" step="0.01" min={0} />}
      {uses('ideal_parts') && <FormInput name="amountPerIdealPart" label="Сума на 1% идеални части (€)" type="number" step="0.01" min={0} />}
      {uses('area') && <FormInput name="amountPerSqm" label="Сума на кв.м (€)" type="number" step="0.01" min={0} />}
      <FormCheckbox name="isActive" label="Правилото е активно" />
    </FormDialog>
  )
}
