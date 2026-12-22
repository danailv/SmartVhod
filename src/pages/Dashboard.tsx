import React from 'react'
import { Link } from 'react-router-dom'
import { Building2, Users, DollarSign, Receipt, TrendingUp, AlertTriangle, Calendar, Clock, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { formatCurrency, formatDate, cn } from '../lib/utils'
import { useData } from '../contexts/DataContext'

export function Dashboard() {
  const { buildings, assessments, payments, expenses, complaints, meetings, apartments, feeTypes, getFinancialSummary } = useData()
  const summary = getFinancialSummary()

  // Stats cards data
  const stats = [
    {
      label: 'Сгради',
      value: buildings.length,
      icon: Building2,
      color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400',
      href: '/buildings',
    },
    {
      label: 'Собственици',
      value: buildings.reduce((acc, b) => acc + (b.totalApartments || 0), 0),
      icon: Users,
      color: 'text-green-600 bg-green-100 dark:bg-green-900/30 dark:text-green-400',
      href: '/owners',
    },
    {
      label: 'Общо начислено',
      value: formatCurrency(summary.totalAssessed),
      icon: DollarSign,
      color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400',
      href: '/assessments',
    },
    {
      label: 'Събрано',
      value: formatCurrency(summary.totalCollected),
      icon: Receipt,
      color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400',
      href: '/payments',
    },
    {
      label: 'Разходи',
      value: formatCurrency(summary.totalExpenses),
      icon: TrendingUp,
      color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/30 dark:text-orange-400',
      href: '/expenses',
    },
    {
      label: 'Баланс',
      value: formatCurrency(summary.balance),
      icon: summary.balance >= 0 ? ArrowUpRight : ArrowDownRight,
      color: summary.balance >= 0
        ? 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400'
        : 'text-red-600 bg-red-100 dark:bg-red-900/30 dark:text-red-400',
      href: '/reports',
    },
  ]

  // Recent assessments
  const recentAssessments = [...assessments]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  // Overdue assessments
  const overdueAssessments = assessments.filter(a =>
    a.status === 'published' && new Date(a.periodEnd) < new Date()
  ).length

  // Pending complaints
  const pendingComplaints = complaints.filter(c => c.status === 'open' || c.status === 'in_progress').length

  // Upcoming meetings
  const upcomingMeetings = meetings
    .filter(m => new Date(m.scheduledAt) >= new Date() && m.status === 'published')
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .slice(0, 3)

  // Helper to get building name
  const getBuildingName = (buildingId: string) => {
    const building = buildings.find(b => b.id === buildingId)
    return building?.name || 'Сграда'
  }

  // Helper to get fee type name
  const getFeeTypeName = (feeTypeId: string) => {
    const feeType = feeTypes.find(f => f.id === feeTypeId)
    return feeType?.name || 'Взнос'
  }

  // Helper to get meeting type label
  const getMeetingTypeLabel = (meetingType: string) => {
    switch (meetingType) {
      case 'general': return 'Общо'
      case 'extraordinary': return 'Вънредно'
      case 'board': return 'Управителен съвет'
      default: return meetingType
    }
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Общ преглед</h1>
          <p className="text-muted-foreground mt-1">Добре дошли в SmartVhod - платформа за управление на имоти</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/reports">Пълен отчет</Link>
          </Button>
          <Button asChild>
            <Link to="/assessments/new">Ново начисление</Link>
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => (
          <Card key={stat.label} className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl font-bold text-foreground mt-1">{stat.value}</p>
                </div>
                <div className={cn('p-3 rounded-xl', stat.color)}>
                  <stat.icon className="h-6 w-6" aria-hidden="true" />
                </div>
              </div>
              {stat.href && (
                <CardFooter className="pt-0">
                  <Button variant="ghost" size="sm" asChild className="w-full justify-start">
                    <Link to={stat.href}>Вижте детайли</Link>
                  </Button>
                </CardFooter>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Alerts Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-warning/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-warning" aria-hidden="true" />
              Просрочени взноси
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-warning">{overdueAssessments}</div>
            <p className="text-sm text-muted-foreground mt-1">
              {overdueAssessments > 0 ? 'Има неплатени взноси след срока' : 'Няма просрочени взноси'}
            </p>
            {overdueAssessments > 0 && (
              <Button asChild variant="outline" size="sm" className="mt-3 w-full">
                <Link to="/assessments?status=overdue">Преглед</Link>
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-destructive/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
              Отворени сигнали
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">{pendingComplaints}</div>
            <p className="text-sm text-muted-foreground mt-1">
              {pendingComplaints > 0 ? 'Има неразгледани сигнали' : 'Всички сигнали са обработени'}
            </p>
            {pendingComplaints > 0 && (
              <Button asChild variant="outline" size="sm" className="mt-3 w-full">
                <Link to="/complaints?status=open">Преглед</Link>
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-primary/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5 text-primary" aria-hidden="true" />
              Предстоящи събрания
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{upcomingMeetings.length}</div>
            <p className="text-sm text-muted-foreground mt-1">
              {upcomingMeetings.length > 0 ? 'Събрания в следващите 30 дни' : 'Няма планирани събрания'}
            </p>
            {upcomingMeetings.length > 0 && (
              <Button asChild variant="outline" size="sm" className="mt-3 w-full">
                <Link to="/meetings">Преглед</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Upcoming Meetings */}
      <div className="grid gap-6 lg:grid-cols-2">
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
            {recentAssessments.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Receipt className="h-12 w-12 mx-auto mb-4 opacity-50" aria-hidden="true" />
                <p>Няма начисления все още</p>
                <Button asChild variant="outline" className="mt-4">
                  <Link to="/assessments/new">Създайте първо начисление</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {recentAssessments.map((assessment) => (
                  <div key={assessment.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={cn('p-2 rounded-lg', assessment.status === 'paid' && 'bg-emerald-100 text-emerald-600', assessment.status === 'published' && 'bg-blue-100 text-blue-600', assessment.status === 'draft' && 'bg-yellow-100 text-yellow-600', assessment.status === 'cancelled' && 'bg-red-100 text-red-600')}>
                        <Receipt className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{getBuildingName(assessment.buildingId)}</p>
                        <p className="text-xs text-muted-foreground">{getFeeTypeName(assessment.feeTypeId)} • {formatDate(assessment.periodStart)} - {formatDate(assessment.periodEnd)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatCurrency(assessment.totalAmount)}</p>
                      <Badge variant={getStatusVariant(assessment.status)} className="text-xs mt-1">
                        {getStatusLabel(assessment.status)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Meetings */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Предстоящи събрания</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link to="/meetings">Всички</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {upcomingMeetings.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" aria-hidden="true" />
                <p>Няма планирани събрания</p>
                <Button asChild variant="outline" className="mt-4">
                  <Link to="/meetings/new">Планирай събрание</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingMeetings.map((meeting) => (
                  <div key={meeting.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <Calendar className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{meeting.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(meeting.scheduledAt)} • {getBuildingName(meeting.buildingId)}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {meeting.meetingType === 'ordinary' ? 'Обикновено' : 'Вънредно'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Financial Summary Chart Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle>Финансов преглед</CardTitle>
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
              <p className="text-sm text-muted-foreground">Наличен баланс</p>
              <p className={cn('text-2xl font-bold', summary.balance >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                {formatCurrency(summary.balance)}
              </p>
            </div>
          </div>
          <div className="mt-6 h-48 bg-muted/30 rounded-lg flex items-center justify-center">
            <p className="text-muted-foreground">График за приходи/разходи (Recharts)</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function getStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' {
  switch (status) {
    case 'paid': return 'success'
    case 'published': return 'info'
    case 'closed': return 'secondary'
    case 'draft': return 'warning'
    case 'cancelled': return 'destructive'
    default: return 'default'
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'paid': return 'Платено'
    case 'published': return 'Публикувано'
    case 'closed': return 'Затворено'
    case 'draft': return 'Чернова'
    case 'cancelled': return 'Анулирано'
    default: return status
  }
}