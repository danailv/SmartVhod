import React, { useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeft, Save, Home, Warehouse, Building2, X, Users, Check } from 'lucide-react'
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
import type { Owner, Apartment } from '../types/entities'

const apartmentSchema = z.object({
  buildingId: z.string().min(1, 'Изберете сграда'),
  entranceId: z.string().min(1, 'Изберете влез'),
  number: z.string().min(1, 'Номерът е задължителен'),
  floor: z.number().int().min(0, 'Етажът не може да бъде отрицателен').max(100, 'Етажът е твърде голям'),
  area: z.number().min(1, 'Площта трябва да е минимум 1 кв.м').max(10000, 'Площта е твърде голяма'),
  idealParts: z.number().int().min(1, 'Идеалните части трябва да са минимум 1').max(100000, 'Идеалните части са твърде много'),
  roomCount: z.number().int().min(0, 'Броят стаи не може да бъде отрицателен').max(50, 'Твърде много стаи'),
  type: z.enum(['residential', 'commercial', 'office', 'garage', 'storage']),
  status: z.enum(['occupied', 'vacant', 'renovation']),
  ownerIds: z.array(z.string()),
  residentIds: z.array(z.string()),
})

type ApartmentFormData = z.infer<typeof apartmentSchema> & {
  buildingId: string
  entranceId: string
  number: string
  floor: number
  area: number
  idealParts: number
  roomCount: number
  type: 'residential' | 'commercial' | 'office' | 'garage' | 'storage'
  status: 'occupied' | 'vacant' | 'renovation'
  ownerIds: string[]
  residentIds: string[]
}

function getOwnersForBuilding(owners: Owner[], buildingId: string) {
  return owners.filter(o => o.ownerships?.some(own => own.buildingId === buildingId && own.isActive))
}

function getOwnerDisplayName(owner: Owner) {
  return `${owner.firstName} ${owner.lastName}`.trim()
}

function getOwnerApartmentNumbers(owner: Owner, apartments: Apartment[], buildingId: string) {
  const ownerships = owner.ownerships?.filter(own => own.buildingId === buildingId && own.isActive) || []
  return ownerships
    .map(own => apartments.find(a => a.id === own.apartmentId)?.number)
    .filter(Boolean)
}

export function ApartmentForm() {
  const navigate = useNavigate()
  const { apartmentId } = useParams<{ apartmentId: string }>()
  const { apartments, buildings, entrances, owners, createApartment, updateApartment } = useData()
  const isEditing = !!apartmentId

  const apartment = apartments.find(a => a.id === apartmentId)
  const building = apartment ? buildings.find(b => b.id === apartment.buildingId) : null
  const buildingEntrances = building ? entrances.filter(e => e.buildingId === building.id) : []
  const buildingOwners = building ? getOwnersForBuilding(owners, building.id) : []

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ApartmentFormData>({
    resolver: zodResolver(apartmentSchema),
    defaultValues: {
      buildingId: '',
      entranceId: '',
      number: '',
      floor: 1,
      area: 50,
      idealParts: 100,
      roomCount: 2,
      type: 'residential' as const,
      status: 'vacant' as const,
      ownerIds: [] as string[],
      residentIds: [] as string[],
    },
  })

  useEffect(() => {
    if (apartment) {
      setValue('buildingId', apartment.buildingId)
      setValue('entranceId', apartment.entranceId)
      setValue('number', apartment.number)
      setValue('floor', apartment.floor)
      setValue('area', apartment.area)
      setValue('idealParts', apartment.idealParts)
      setValue('roomCount', apartment.roomCount)
      setValue('type', apartment.type)
      setValue('status', apartment.status)
      setValue('ownerIds', apartment.ownerIds || [])
      setValue('residentIds', apartment.residentIds || [])
    }
  }, [apartment, setValue])

  // Update building owners/entrances when building changes
  const watchedBuildingId = watch('buildingId')
  useEffect(() => {
    if (watchedBuildingId) {
      setValue('entranceId', '')
      setValue('ownerIds', [])
      setValue('residentIds', [])
    }
  }, [watchedBuildingId, setValue])

  const onSubmit = async (data: ApartmentFormData) => {
    try {
      const apartmentData = {
        buildingId: data.buildingId,
        entranceId: data.entranceId,
        number: data.number,
        floor: data.floor,
        area: data.area,
        idealParts: data.idealParts,
        roomCount: data.roomCount,
        type: data.type,
        status: data.status,
        ownerIds: data.ownerIds,
        residentIds: data.residentIds,
      }
      if (isEditing) {
        await updateApartment(apartmentId!, apartmentData)
        toast({ title: 'Успешно', description: 'Апартаментът е актуализиран' })
      } else {
        await createApartment(apartmentData)
        toast({ title: 'Успешно', description: 'Апартаментът е създаден' })
      }
      navigate('/apartments')
    } catch (error) {
      toast({ title: 'Грешка', description: error instanceof Error ? error.message : 'Неуспешно запазване', variant: 'destructive' })
    }
  }

  const ownerOptions = buildingOwners.map(owner => ({
    value: owner.id,
    label: `${getOwnerDisplayName(owner)} (${getOwnerApartmentNumbers(owner, apartments, watchedBuildingId).join(', ') || 'няма апартаменти'})`,
  }))

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isEditing ? 'Редактиране на апартамент' : 'Нов апартамент'}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? 'Актуализирайте данните на апартамента' : 'Попълнете информацията за новия апартамент'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Building Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" aria-hidden="true" />
              Сграда
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="buildingId">Сграда *</Label>
              <Select
                options={buildings.map(b => ({ value: b.id, label: `${b.name} - ${b.address}` }))}
                onValueChange={value => setValue('buildingId', value)}
                {...register('buildingId')}
              />
              {errors.buildingId && <p className="text-sm text-destructive" role="alert">{errors.buildingId.message}</p>}
            </div>
          </CardContent>
        </Card>

        {/* Apartment Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" aria-hidden="true" />
              Детайли на апартамента
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="entranceId">Влез *</Label>
                <Select
                  options={buildingEntrances.map(e => ({ value: e.id, label: e.name }))}
                  onValueChange={value => setValue('entranceId', value)}
                  {...register('entranceId')}
                  disabled={!watchedBuildingId}
                />
                {errors.entranceId && <p className="text-sm text-destructive" role="alert">{errors.entranceId.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="number">Номер *</Label>
                <Input
                  id="number"
                  placeholder="напр. 5, А-12, 3Б"
                  {...register('number')}
                  aria-invalid={!!errors.number}
                />
                {errors.number && <p className="text-sm text-destructive" role="alert">{errors.number.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="floor">Етаж *</Label>
                <Input
                  id="floor"
                  type="number"
                  min="0"
                  max="100"
                  {...register('floor')}
                  aria-invalid={!!errors.floor}
                />
                {errors.floor && <p className="text-sm text-destructive" role="alert">{errors.floor.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="roomCount">Брой стаи *</Label>
                <Input
                  id="roomCount"
                  type="number"
                  min="0"
                  max="50"
                  {...register('roomCount')}
                  aria-invalid={!!errors.roomCount}
                />
                {errors.roomCount && <p className="text-sm text-destructive" role="alert">{errors.roomCount.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="area">Площ (кв.м) *</Label>
                <Input
                  id="area"
                  type="number"
                  min="1"
                  max="10000"
                  step="0.1"
                  {...register('area')}
                  aria-invalid={!!errors.area}
                />
                {errors.area && <p className="text-sm text-destructive" role="alert">{errors.area.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="idealParts">Идеални части *</Label>
                <Input
                  id="idealParts"
                  type="number"
                  min="1"
                  max="100000"
                  {...register('idealParts')}
                  aria-invalid={!!errors.idealParts}
                />
                {errors.idealParts && <p className="text-sm text-destructive" role="alert">{errors.idealParts.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Тип апартамент *</Label>
              <Select
                options={[
                  { value: 'residential', label: 'Жилищен' },
                  { value: 'commercial', label: 'Търговски' },
                  { value: 'office', label: 'Офис' },
                  { value: 'garage', label: 'Гараж' },
                  { value: 'storage', label: 'Склад' },
                ]}
                onValueChange={value => setValue('type', value as any)}
                {...register('type')}
              />
              {errors.type && <p className="text-sm text-destructive" role="alert">{errors.type.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Статус *</Label>
              <Select
                options={[
                  { value: 'occupied', label: 'Зает' },
                  { value: 'vacant', label: 'Свободен' },
                  { value: 'renovation', label: 'В ремонт' },
                ]}
                onValueChange={value => setValue('status', value as any)}
                {...register('status')}
              />
              {errors.status && <p className="text-sm text-destructive" role="alert">{errors.status.message}</p>}
            </div>
          </CardContent>
        </Card>

        {/* Owner Assignment */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" aria-hidden="true" />
              Собственици
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ownerIds">Собственици</Label>
              {ownerOptions.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto border rounded-md p-3">
                  {ownerOptions.map(option => (
                    <label key={option.value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        value={option.value}
                        checked={(watch('ownerIds') || []).includes(option.value)}
                        onChange={(e) => {
                          const current = watch('ownerIds') || []
                          if (e.target.checked) {
                            setValue('ownerIds', [...current, option.value])
                          } else {
                            setValue('ownerIds', current.filter(id => id !== option.value))
                          }
                        }}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                      />
                      <span className="text-sm">{option.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Няма собственици за избраната сграда</p>
              )}
              {errors.ownerIds && <p className="text-sm text-destructive" role="alert">{errors.ownerIds.message}</p>}
            </div>
            {ownerOptions.length === 0 && watchedBuildingId && (
              <p className="text-sm text-muted-foreground">
                Няма собственици за избраната сграда. Можете да добавите собственик от страницата{' '}
                <Link to="/owners/new" className="text-primary underline hover:no-underline">
                  Собственици
                </Link>
                .
              </p>
            )}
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