import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Download, FolderOpen, Trash2, Upload } from 'lucide-react'
import { z } from 'zod'
import { useConfirm } from '../components/common/confirm'
import { BuildingField, BuildingFilter, FilterSelect, useBuildingOptions } from '../components/common/filters'
import { FormDialog, FormInput, FormSelect, FormTextarea } from '../components/common/form'
import { EmptyState, PageHeader, SearchInput, Toolbar, usePagination } from '../components/common/page'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useData, useUser } from '../contexts/AuthContext'
import { downloadDataUrl } from '../lib/export'
import { DOCUMENT_ACCESS, DOCUMENT_CATEGORY, optionsOf } from '../lib/labels'
import { attempt, run } from '../lib/run'
import { request } from '../lib/session'
import { formatDate, matches } from '../lib/utils'
import { choice, optionalText, text } from '../lib/validation'
import type { Document } from '../types/entities'

const MAX_BYTES = 1024 * 1024
const formatSize = (bytes: number) => (bytes >= MAX_BYTES ? `${(bytes / MAX_BYTES).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export function Documents() {
  const { documents, buildings } = useData()
  const { canEdit } = useUser()
  const editable = canEdit('documents')
  const confirm = useConfirm()
  const [uploading, setUploading] = useState(false)
  const [query, setQuery] = useState('')
  const [building, setBuilding] = useState('')
  const [category, setCategory] = useState('')
  const rows = documents
    .filter((d) => matches(query, d.title, d.description, d.fileName) && (!building || d.buildingId === building) && (!category || d.category === category))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const page = usePagination(rows)

  const remove = async (d: Document) => {
    if (await confirm({ title: `Изтриване на „${d.title}“?`, description: 'Файлът ще бъде изтрит окончателно.', confirmLabel: 'Изтрий', destructive: true }) !== undefined) await run('deleteDocument', [d.id], 'Документът е изтрит')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Документи" actions={editable && <Button onClick={() => setUploading(true)}><Upload /> Качи документ</Button>} />
      <Toolbar>
        <SearchInput value={query} onChange={setQuery} placeholder="Име на документ" />
        <BuildingFilter value={building} onChange={setBuilding} />
        <FilterSelect label="Категория" all="Всички категории" options={optionsOf(DOCUMENT_CATEGORY)} value={category} onChange={setCategory} />
      </Toolbar>
      <Card>
        {rows.length === 0 ? <EmptyState icon={FolderOpen} title="Няма документи." /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Документ</TableHead><TableHead>Категория</TableHead><TableHead>Сграда</TableHead>{editable && <TableHead>Достъп</TableHead>}<TableHead>Качен</TableHead><TableHead><span className="sr-only">Действия</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {page.rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell><span className="font-medium">{d.title}</span><span className="block break-all text-xs text-muted-foreground">{d.fileName}, {formatSize(d.fileSize)}</span></TableCell>
                  <TableCell>{DOCUMENT_CATEGORY[d.category]}</TableCell><TableCell>{buildings.find((b) => b.id === d.buildingId)?.name}</TableCell>
                  {editable && <TableCell>{DOCUMENT_ACCESS[d.accessLevel]}</TableCell>}
                  <TableCell>{formatDate(d.createdAt)}<span className="block text-xs text-muted-foreground">{d.uploadedBy}</span></TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="icon" onClick={() => void attempt(async () => downloadDataUrl(await request<string>({ action: 'readDocument', id: d.id }), d.fileName))} aria-label={`Изтегли ${d.title}`}><Download /></Button>
                    {editable && <Button variant="ghost" size="icon" onClick={() => remove(d)} aria-label={`Изтрий ${d.title}`}><Trash2 /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {page.pager}
      </Card>
      {uploading && <UploadDialog onClose={() => setUploading(false)} />}
    </div>
  )
}

const schema = z.object({
  title: text('Въведете име'),
  description: optionalText,
  buildingId: choice('Изберете сграда'),
  category: z.enum(['protocol', 'contract', 'invoice', 'act', 'correspondence', 'legal', 'technical', 'other']),
  accessLevel: z.enum(['public', 'owners', 'board', 'management']),
})

const readDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result as string)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(file)
})

function UploadDialog({ onClose }: { onClose: () => void }) {
  const buildingOptions = useBuildingOptions()
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string>()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', buildingId: buildingOptions.length === 1 ? buildingOptions[0]!.value : '', category: 'other' as const, accessLevel: 'owners' as const },
  })
  const check = (file: File | undefined) => (!file ? 'Изберете файл' : file.size > MAX_BYTES ? 'Файлът е над 1 MB' : undefined)

  return (
    <FormDialog form={form} title="Качване на документ" submitLabel="Качи" onClose={onClose}
      onSubmit={async (values) => {
        const file = fileInput.current?.files?.[0]
        const problem = check(file)
        setFileError(problem)
        if (!file || problem) return
        try {
          const content = await readDataUrl(file)
          if ((await attempt(() => request({ action: 'uploadDocument', data: { ...values, fileName: file.name, fileSize: file.size }, content }), 'Документът е качен')).ok) onClose()
        } catch {
          setFileError('Файлът не може да бъде прочетен')
        }
      }}>
      <Input ref={fileInput} type="file" label="Файл" hint="До 1 MB" error={fileError} onChange={(e) => {
        const file = e.target.files?.[0]
        setFileError(check(file))
        if (file && !form.getValues('title')) form.setValue('title', file.name.replace(/\.[^.]+$/, ''))
      }} />
      <FormInput name="title" label="Име на документа" />
      <BuildingField options={buildingOptions} />
      <FormSelect name="category" label="Категория" options={optionsOf(DOCUMENT_CATEGORY)} />
      <FormSelect name="accessLevel" label="Кой го вижда" options={optionsOf(DOCUMENT_ACCESS)} />
      <FormTextarea name="description" label="Описание (по избор)" rows={2} />
    </FormDialog>
  )
}
