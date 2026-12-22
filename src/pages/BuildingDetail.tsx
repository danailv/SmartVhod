import React from 'react'
import { useParams, Link } from 'react-router-dom'
import { Building2, Users, DollarSign, Receipt, MapPin, Calendar, FileText, ArrowLeft, Edit, Trash2, Plus, ChevronDown } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/table'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs'
import { formatCurrency, formatDate } from '../lib/utils'
import { cn } from '../lib/utils'

export function BuildingDetail() {
  const { buildingId } = useParams<{ buildingId: string }>()
  const { buildings, apartments, owners, assessments, payments, expenses, meetings, getFinancialSummary } = useData()

  const building = buildings.find(b => b.id === buildingId)

  if (!building) {
    return (
      <div className="text-center py-12">
        <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
        <h3 className="text-lg font-medium text-foreground mb-2">Сградата не е намерена</h3>
        <Button asChild variant="outline">
          <Link to="/buildings">Обратно към сградите</Link>
        </Button>
      </div>
    )
  }

  const buildingApartments = apartments.filter(a => a.buildingId === buildingId)
  const buildingOwners = owners.filter(o => o.ownerships?.some(own => own.buildingId === buildingId))
  const buildingAssessments = assessments.filter(a => a.buildingId === buildingId)
  const buildingPayments = payments.filter(p => p.buildingId === buildingId)
  const buildingExpenses = expenses.filter(e => e.buildingId === buildingId)
  const buildingMeetings = meetings.filter(m => m.buildingId === buildingId)

  const summary = getFinancialSummary(buildingId)

  const overdueCount = buildingAssessments.filter(a => a.status === 'closed' && a.balance > 0).length
  const pendingCount = buildingAssessments.filter(a => a.status === 'published').length
  const paidCount = buildingAssessments.filter(a => a.status === 'paid').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/buildings">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{building.name}</h1>
            <p className="text-muted-foreground">{building.address}, {building.city} {building.postalCode}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to={`/buildings/${buildingId}/edit`}>
              <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
              Редакция
            </Link>
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Апартаменти</p>
                <p className="text-3xl font-bold text-foreground">{buildingApartments.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Собственици</p>
                <p className="text-3xl font-bold text-foreground">{buildingOwners.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400">
                <Users className="h-6 w-6" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Начислено</p>
                <p className="text-3xl font-bold text-foreground">{formatCurrency(summary.totalAssessed)}</p>
              </div>
              <div className="p-3 rounded-xl bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
                <DollarSign className="h-6 w-6" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Баланс</p>
                <p className={cn('text-3xl font-bold', summary.balance >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                  {formatCurrency(summary.balance)}
                </p>
              </div>
              <div className={cn('p-3 rounded-xl', summary.balance >= 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600')}>
                <Receipt className="h-6 w-6" aria-hidden="true" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Badges */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="text-sm">Етажи: {building.totalFloors}</Badge>
        <Badge variant="outline" className="text-sm">Входове: {building.totalEntrances}</Badge>
        <Badge variant="outline" className="text-sm">Апартаменти: {building.totalApartments}</Badge>
        <Badge variant={overdueCount > 0 ? 'destructive' : 'success'} className="text-sm">
          Просрочени: {overdueCount}
        </Badge>
        <Badge variant={pendingCount > 0 ? 'warning' : 'success'} className="text-sm">
          Очаквани: {pendingCount}
        </Badge>
        <Badge variant="success" className="text-sm">
          Платени: {paidCount}
        </Badge>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Общ преглед</TabsTrigger>
          <TabsTrigger value="apartments">Апартаменти</TabsTrigger>
          <TabsTrigger value="owners">Собственици</TabsTrigger>
          <TabsTrigger value="finances">Финанси</TabsTrigger>
          <TabsTrigger value="meetings">Събрания</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Financial Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Финансов общ преглед</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Общо начислено</p>
                  <p className="text-2xl font-bold text-foreground">{formatCurrency(summary.totalAssessed)}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Събрано</p>
                  <p className="text-2xl font-bold text-emerald-600">{formatCurrency(summary.totalCollected)}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Разходи</p>
                  <p className="text-2xl font-bold text-orange-600">{formatCurrency(summary.totalExpenses)}</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Събираемост</p>
                  <p className="text-2xl font-bold text-primary">{summary.collectionRate.toFixed(1)}%</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Assessments */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Последни начисления</CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/assessments">Всички</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Период</TableHead>
                      <TableHead>Тип взнос</TableHead>
                      <TableHead className="text-right">Сума</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead>Срок</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {buildingAssessments.slice(0, 5).map(assessment => (
                      <TableRow key={assessment.id}>
                        <TableCell>{formatDate(assessment.periodStart)} - {formatDate(assessment.periodEnd)}</TableCell>
                        <TableCell>{assessment.feeTypeId || 'Взнос'}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(assessment.amount)}</TableCell>
                        <TableCell>
                          <Badge variant={getStatusVariant(assessment.status)}>{getStatusLabel(assessment.status)}</Badge>
                        </TableCell>
                        <TableCell>{formatDate(assessment.periodEnd)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Meetings */}
          <Card>
            <CardHeader>
              <CardTitle>Предстоящи събрания</CardTitle>
            </CardHeader>
            <CardContent>
              {buildingMeetings.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">Няма планирани събрания</p>
              ) : (
                <div className="space-y-3">
                  {buildingMeetings.map(meeting => (
                    <div key={meeting.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                          <Calendar className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-medium">{meeting.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatDate(meeting.scheduledAt)} • {meeting.meetingType === 'ordinary' ? 'Общо' : 'Вънредно'}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">{meeting.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Apartments Tab */}
        <TabsContent value="apartments">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Апартаменти в сграда</h2>
            <Button asChild>
              <Link to="/apartments/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Нов апартамент
              </Link>
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              {buildingApartments.length === 0 ? (
                <div className="text-center py-12">
                  <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
                  <p className="text-muted-foreground">Няма добавени апартаменти</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>№</TableHead>
                        <TableHead>Етаж</TableHead>
                        <TableHead>Площ (кв.м)</TableHead>
                        <TableHead>Идеални части</TableHead>
                        <TableHead>Тип</TableHead>
                        <TableHead>Собственик</TableHead>
                        <TableHead>Статус</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {buildingApartments.map((apartment, index) => (
                        <TableRow key={apartment.id}>
                          <TableCell>{apartment.number}</TableCell>
                          <TableCell>{apartment.floor}</TableCell>
                          <TableCell>{apartment.area}</TableCell>
                          <TableCell>{apartment.idealParts}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{apartment.type === 'residential' ? 'Жилищен' : 'Нежилищен'}</Badge>
                          </TableCell>
                          <TableCell>
                            {apartment.ownerIds && apartment.ownerIds.length > 0 ? (
                              <span className="text-green-600">Има собственик</span>
                            ) : (
                              <span className="text-muted-foreground">Няма собственик</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={apartment.status === 'occupied' ? 'success' : apartment.status === 'vacant' ? 'secondary' : 'warning'}>
                              {apartment.status === 'occupied' ? 'Зает' : apartment.status === 'vacant' ? 'Свободен' : 'Ремонт'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Owners Tab */}
        <TabsContent value="owners">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Собственици</h2>
            <Button asChild>
              <Link to="/owners/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Нов собственик
              </Link>
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              {buildingOwners.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
                  <p className="text-muted-foreground">Няма добавени собственици</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Име</TableHead>
                        <TableHead>Телефон</TableHead>
                        <TableHead>Имейл</TableHead>
                        <TableHead>Апартаменти</TableHead>
                        <TableHead>Тип</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {buildingOwners.map(owner => (
                        <TableRow key={owner.id}>
                          <TableCell className="font-medium">{owner.firstName} {owner.lastName}</TableCell>
                          <TableCell>{owner.phone || '-'}</TableCell>
                          <TableCell>{owner.email || '-'}</TableCell>
                          <TableCell>{owner.ownerships?.filter(o => o.buildingId === buildingId).map(o => o.apartmentId).join(', ') || '-'}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{owner.isCompany ? 'Фирма' : 'Физическо лице'}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Finances Tab */}
        <TabsContent value="finances">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Начисления</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {buildingAssessments.slice(0, 10).map(assessment => (
                    <div key={assessment.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div>
                        <p className="font-medium text-sm">{assessment.feeTypeId || 'Взнос'}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(assessment.periodStart)} - {formatDate(assessment.periodEnd)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{formatCurrency(assessment.amount)}</p>
                        <Badge variant={getStatusVariant(assessment.status)} className="text-xs">{getStatusLabel(assessment.status)}</Badge>
                      </div>
                    </div>
                  ))}
                  {buildingAssessments.length === 0 && <p className="text-muted-foreground text-center py-4">Няма начисления</p>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Плащания</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {buildingPayments.slice(0, 10).map(payment => (
                    <div key={payment.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div>
                        <p className="font-medium text-sm">Платеж #{payment.id.slice(0, 8)}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(payment.paymentDate)} • {payment.paymentMethod === 'bank_transfer' ? 'Банков превод' : payment.paymentMethod === 'cash' ? 'В брой' : 'Карта'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-emerald-600">{formatCurrency(payment.amount)}</p>
                        <Badge variant={payment.status === 'completed' ? 'success' : 'warning'} className="text-xs">
                          {payment.status === 'completed' ? 'Получено' : 'Очаквано'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {buildingPayments.length === 0 && <p className="text-muted-foreground text-center py-4">Няма плащания</p>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Разходи</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {buildingExpenses.slice(0, 10).map(expense => (
                    <div key={expense.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div>
                        <p className="font-medium text-sm">{expense.description}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(expense.date)} • {expense.category}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-orange-600">{formatCurrency(expense.amount)}</p>
                        <Badge variant={expense.status === 'paid' ? 'success' : 'warning'} className="text-xs">
                          {expense.status === 'paid' ? 'Платен' : 'Очакван'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {buildingExpenses.length === 0 && <p className="text-muted-foreground text-center py-4">Няма разходи</p>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Бързи действия</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button asChild variant="outline" className="w-full justify-start gap-2">
                  <Link to="/assessments/new">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Ново начисление
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full justify-start gap-2">
                  <Link to="/payments/new">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Регистрирай плащане
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full justify-start gap-2">
                  <Link to="/expenses/new">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Нов разход
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full justify-start gap-2">
                  <Link to="/meetings/new">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Планирай събрание
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Meetings Tab */}
        <TabsContent value="meetings">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Събрания</h2>
            <Button asChild>
              <Link to="/meetings/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Ново събрание
              </Link>
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              {buildingMeetings.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
                  <p className="text-muted-foreground">Няма планирани събрания</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Заглавие</TableHead>
                        <TableHead>Тип</TableHead>
                        <TableHead>Дата</TableHead>
                        <TableHead>Статус</TableHead>
                        <TableHead>Повестка</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {buildingMeetings.map(meeting => (
                        <TableRow key={meeting.id}>
                          <TableCell className="font-medium">{meeting.title}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {meeting.meetingType === 'ordinary' ? 'Общо' : 'Вънредно'}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatDate(meeting.scheduledAt)}</TableCell>
                          <TableCell>
                            <Badge variant={meeting.status === 'published' ? 'info' : meeting.status === 'completed' ? 'success' : 'secondary'}>
                              {meeting.status === 'published' ? 'Планирано' : meeting.status === 'completed' ? 'Проведено' : meeting.status === 'draft' ? 'Чернова' : 'Отменено'}
                            </Badge>
                          </TableCell>
                          <TableCell>{meeting.agendaItems?.length || 0}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function getStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' {
  switch (status) {
    case 'paid': return 'success'
    case 'closed': return 'destructive'
    case 'published': return 'info'
    case 'draft': return 'warning'
    case 'cancelled': return 'secondary'
    default: return 'default'
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'paid': return 'Платено'
    case 'closed': return 'Затворено'
    case 'published': return 'Публикувано'
    case 'draft': return 'Чернова'
    case 'cancelled': return 'Анулирано'
    default: return status
  }
}