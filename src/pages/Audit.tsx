import { useState } from 'react'
import { Download } from 'lucide-react'
import { FilterSelect } from '../components/common/filters'
import { EmptyState, PageHeader, SearchInput, StatusBadge, Toolbar, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData } from '../contexts/AuthContext'
import { downloadCsv } from '../lib/export'
import { AUDIT_ACTION, AUDIT_ENTITY, ROLE, optionsOf } from '../lib/labels'
import { formatDateTime, matches, today } from '../lib/utils'
import type { AuditLog } from '../types/entities'

const show = (value: unknown) => (value === null || value === undefined || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value))
const changesOf = (log: AuditLog) => Object.keys({ ...log.oldValues, ...log.newValues }).map((key) => ({ key, before: log.oldValues?.[key], after: log.newValues?.[key], hasBefore: !!log.oldValues && key in log.oldValues }))

export function Audit() {
  const { auditLogs } = useData()
  const [query, setQuery] = useState('')
  const [action, setAction] = useState('')
  const [entity, setEntity] = useState('')
  const rows = auditLogs
    .filter((l) => matches(query, l.userName, l.entityName) && (!action || l.action === action) && (!entity || l.entityType === entity))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const page = usePagination(rows)

  return (
    <div className="space-y-6">
      <PageHeader title="Одитен журнал" description="Кой какво е променил и кога. Записите не могат да се редактират." actions={
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`zhurnal-${today()}`, ['Дата', 'Потребител', 'Роля', 'Действие', 'Вид', 'Запис'], rows.map((l) => [formatDateTime(l.createdAt), l.userName, ROLE[l.userRole], AUDIT_ACTION[l.action].label, AUDIT_ENTITY[l.entityType], l.entityName]))}><Download /> Експорт</Button>
      } />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Потребител или запис" />
        <FilterSelect label="Действие" all="Всички действия" options={optionsOf(AUDIT_ACTION)} value={action} onChange={setAction} />
        <FilterSelect label="Вид запис" all="Всички записи" options={optionsOf(AUDIT_ENTITY)} value={entity} onChange={setEntity} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState title="Няма записи, които отговарят на филтрите." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Дата</TableHead><TableHead>Потребител</TableHead><TableHead>Действие</TableHead><TableHead>Запис</TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map((log) => {
                const changes = changesOf(log)
                return (
                  <TableRow key={log.id} className="align-top">
                    <TableCell className="whitespace-nowrap">{formatDateTime(log.createdAt)}</TableCell>
                    <TableCell>{log.userName}<span className="block text-xs text-muted-foreground">{ROLE[log.userRole]}</span></TableCell>
                    <TableCell><StatusBadge status={AUDIT_ACTION[log.action]} /></TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">{AUDIT_ENTITY[log.entityType]}:</span> {log.entityName}
                      {changes.length > 0 && (
                        <details className="mt-1 text-xs">
                          <summary className="cursor-pointer text-primary">Подробности</summary>
                          <ul className="mt-1 space-y-0.5">
                            {changes.map((c) => <li key={c.key} className="break-all"><span className="font-mono text-muted-foreground">{c.key}</span>: {c.hasBefore && `${show(c.before)} → `}{show(c.after)}</li>)}
                          </ul>
                        </details>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        {page.pager}
      </Card>
    </div>
  )
}
