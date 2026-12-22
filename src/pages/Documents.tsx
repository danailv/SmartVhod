import { useState } from 'react'
import { Search, FileText, Download, Tag } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useData } from '@/contexts/DataContext'
import { useAuth } from '@/contexts/AuthContext'

export function Documents() {
  const { documents, buildings } = useData()
  const { role, user } = useAuth()
  const [searchTerm, setSearchTerm] = useState('')

  const filteredDocuments = documents.filter(d =>
    (d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
    buildings.find(b => b.id === d.buildingId)?.name.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (role === 'system_admin' || !user?.buildingIds?.length || user.buildingIds.includes(d.buildingId || ''))
  )

  const getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Документи</h1>
          <p className="text-muted-foreground">Протоколи, договори, отчети и нормативни документи на сградата.</p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Търсене на документ..."
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {filteredDocuments.length > 0 ? (
          filteredDocuments.map(d => (
            <Card key={d.id} className="flex flex-col">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-full text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        {getBuildingName(d.buildingId || '')}
                      </div>
                      <CardTitle className="text-lg">{d.title}</CardTitle>
                    </div>
                  </div>
                  <Badge variant="outline">{d.category}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <p className="text-sm text-muted-foreground">{d.description}</p>
                <div className="flex flex-wrap gap-1">
                  {d.tags.map(t => (
                    <span key={t} className="inline-flex items-center text-xs bg-muted px-2 py-1 rounded-md">
                      <Tag className="mr-1 h-3 w-3" /> {t}
                    </span>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="border-t pt-4 flex justify-between items-center text-xs text-muted-foreground">
                <span>{formatFileSize(d.fileSize)}</span>
                <Button variant="outline" size="sm" onClick={() => alert(`Изтегляне на ${d.fileName}`)}>
                  <Download className="mr-2 h-4 w-4" /> Изтегли
                </Button>
              </CardFooter>
            </Card>
          ))
        ) : (
          <div className="col-span-2 text-center py-12 text-muted-foreground">
            Няма намерени документи.
          </div>
        )}
      </div>
    </div>
  )
}
