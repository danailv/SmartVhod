import React, { useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save, Users, Mail, Phone, Building2, Home, User, X, IdCard } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../components/ui/card'
import { Select } from '../components/ui/select'
import { toast } from '../components/ui/use-toast'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

const residentSchema = z.object({
  firstName: z.string().min(1, 'Първото име е задължително'),
  lastName: z.string().min(1, 'Фамилията е задължителна'),
  email: z.string().email('Невалиден имейл адрес').optional().or(z.literal('')),
  phone: z.string().min(1, 'Телефонът е задължителен'),
  idNumber: z.string().optional(),
  residencyStatus: z.enum(['owner', 'tenant', 'family', 'other']),
  apartmentId: z.string().optional(),
  buildingId: z.string().optional(),
  moveInDate: z.string().optional(),
  moveOutDate: z.string().optional(),
  emergencyContact: z.string().optional(),
  emergencyPhone: z.string().optional(),
})

type ResidentFormData = z.infer<typeof residentSchema>

export function ResidentForm() {
  const navigate = useNavigate()
  const { residentId } = useParams<{ residentId: string }>()
  const { residents, buildings, apartments, owners, createResident, updateResident } = useData()
  const isEditing = !!residentId

  const resident = residents.find(r => r.id === residentId)

  const availableApartments = useMemo(() => {
    if (resident?.apartmentId) {
      return apartments
    }
    return apartments.filter(a => a.status === 'occupied' || a.status === 'vacant')
  }, [apartments, resident])

  const availableBuildings = useMemo(() => {
    if (resident?.buildingId) {
      return buildings
    }
    return buildings
  }, [buildings, resident])

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResidentFormData>({
    resolver: zodResolver(residentSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      idNumber: '',
      residencyStatus: 'tenant',
      apartmentId: '',
      buildingId: '',
      moveInDate: new Date().toISOString().split('T')[0],
      moveOutDate: '',
      emergencyContact: '',
      emergencyPhone: '',
    },
  })

  const watchedBuildingId = watch('buildingId')
  const watchedApartmentId = watch('apartmentId')

  useEffect(() => {
    if (resident) {
      setValue('firstName', resident.firstName)
      setValue('lastName', resident.lastName)
      setValue('email', resident.email || '')
      setValue('phone', resident.phone)
      setValue('idNumber', resident.idNumber || '')
      setValue('residencyStatus', resident.residencyStatus)
      setValue('apartmentId', resident.apartmentId || '')
      setValue('buildingId', resident.buildingId || '')
      setValue('moveInDate', resident.moveInDate?.split('T')[0] || '')
      setValue('moveOutDate', resident.moveOutDate?.split('T')[0] || '')
      setValue('emergencyContact', resident.emergencyContact || '')
      setValue('emergencyPhone', resident.emergencyPhone || '')
    }
  }, [resident, setValue])

  // Filter apartments by selected building
  const filteredApartments = useMemo(() => {
    if (!watchedBuildingId) return availableApartments
    return availableApartments.filter(a => a.buildingId === watchedBuildingId)
  }, [watchedBuildingId, availableApartments])

  // Reset apartment when building changes
  useEffect(() => {
    if (watchedBuildingId && watchedApartmentId) {
      const apartment = apartments.find(a => a.id === watchedApartmentId)
      if (apartment && apartment.buildingId !== watchedBuildingId) {
        setValue('apartmentId', '')
      }
    }
  }, [watchedBuildingId, watchedApartmentId, apartments, setValue])

  const onSubmit = async (data: ResidentFormData) => {
    try {
      const residentData = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email || '',
        phone: data.phone,
        idNumber: data.idNumber || '',
        residencyStatus: data.residencyStatus,
        apartmentId: data.apartmentId || undefined,
        buildingId: data.buildingId || undefined,
        moveInDate: data.moveInDate || undefined,
        moveOutDate: data.moveOutDate || undefined,
        emergencyContact: data.emergencyContact || undefined,
        emergencyPhone: data.emergencyPhone || undefined,
      }

      if (isEditing) {
        await updateResident(residentId!, residentData as any)
        toast({ title: 'Успешно', description: 'Резидентът е актуализиран' })
      } else {
        await createResident(residentData as any)
        toast({ title: 'Успешно', description: 'Резидентът е създаден' })
      }
      navigate('/residents')
    } catch (error) {
      toast({ title: 'Грешка', description: error instanceof Error ? error.message : 'Неуспешно запазване', variant: 'destructive' })
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isEditing ? 'Редактиране на резидент' : 'Нов резидент'}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? 'Актуализирайте данните на резидента' : 'Попълнете информацията за новия резидент'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" aria-hidden="true" />
              Лични данни
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">Първо име *</Label>
                <Input
                  id="firstName"
                  placeholder="Мария"
                  {...register('firstName')}
                  aria-invalid={!!errors.firstName}
                />
                {errors.firstName && <p className="text-sm text-destructive" role="alert">{errors.firstName.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Фамилия *</Label>
                <Input
                  id="lastName"
                  placeholder="Георгиева"
                  {...register('lastName')}
                  aria-invalid={!!errors.lastName}
                />
                {errors.lastName && <p className="text-sm text-destructive" role="alert">{errors.lastName.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Телефон *</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="phone"
                    placeholder="0888 123 456"
                    {...register('phone')}
                    className="pl-10"
                    aria-invalid={!!errors.phone}
                  />
                </div>
                {errors.phone && <p className="text-sm text-destructive" role="alert">{errors.phone.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Имейл</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="maria@email.com"
                    {...register('email')}
                    className="pl-10"
                    aria-invalid={!!errors.email}
                  />
                </div>
                {errors.email && <p className="text-sm text-destructive" role="alert">{errors.email.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="idNumber">ЕГН / ЛНЧ</Label>
                <div className="relative">
                  <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="idNumber"
                    placeholder="10 цифри"
                    {...register('idNumber')}
                    maxLength={10}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="residencyStatus">Статус на пребиваване *</Label>
                <Select
                  options={[
                    { value: 'owner', label: 'Собственик' },
                    { value: 'tenant', label: 'Наемник' },
                    { value: 'family', label: 'Член на семейството' },
                    { value: 'other', label: 'Друг' },
                  ]}
                  placeholder="Изберете статус"
                  onValueChange={value => setValue('residencyStatus', value as any)}
                  error={errors.residencyStatus?.message}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" aria-hidden="true" />
              Местоположение
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="buildingId">Сграда</Label>
                <Select
                  options={[
                    { value: '', label: '— Без сграда —' },
                    ...availableBuildings.map(b => ({ value: b.id, label: `${b.name} - ${b.address}` })),
                  ]}
                  placeholder="Изберете сграда (по избор)"
                  onValueChange={value => setValue('buildingId', value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="apartmentId">Апартамент</Label>
                <Select
                  options={[
                    { value: '', label: '— Без апартамент —' },
                    ...filteredApartments.map(apt => ({ value: apt.id, label: `№${apt.number} - етаж ${apt.floor} - ${apt.area} кв.м` })),
                  ]}
                  placeholder="Изберете апартамент (по избор)"
                  onValueChange={value => setValue('apartmentId', value)}
                  hint={filteredApartments.length === 0 && watchedBuildingId ? 'Няма апартаменти в избраната сграда' : undefined}
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="moveInDate">Дата на настаняване</Label>
                <Input
                  id="moveInDate"
                  type="date"
                  {...register('moveInDate')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="moveOutDate">Дата на напускане</Label>
                <Input
                  id="moveOutDate"
                  type="date"
                  {...register('moveOutDate')}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Emergency Contact */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="h-5 w-5" aria-hidden="true" />
              Контакт за спешни случаи
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="emergencyContact">Име на контактно лице</Label>
                <Input
                  id="emergencyContact"
                  placeholder="напр. Иван Петров"
                  {...register('emergencyContact')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergencyPhone">Телефон на контактно лице</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="emergencyPhone"
                    placeholder="0888 123 456"
                    {...register('emergencyPhone')}
                    className="pl-10"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card>
          <CardFooter className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>
              <X className="mr-2 h-4 w-4" aria-hidden="true" />
              Отказ
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Save className="mr-2 h-4 w-4" aria-hidden="true" />
              {isSubmitting ? 'Запазване...' : 'Запази'}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  )
}