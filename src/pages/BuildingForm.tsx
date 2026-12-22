import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save, Building2, MapPin, X, Plus, Users } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { toast } from '../components/ui/use-toast'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

const buildingSchema = z.object({
  name: z.string().min(2, 'Името трябва да е минимум 2 символа'),
  address: z.string().min(5, 'Адресът трябва да е минимум 5 символа'),
  city: z.string().min(2, 'Градът трябва да е минимум 2 символа'),
  postalCode: z.string().min(4, 'Пощенски кодът трябва да е 4 цифри').max(4, 'Пощенски кодът трябва да е 4 цифри'),
  totalFloors: z.number().min(1, 'Трябва да има минимум 1 етаж').max(50, 'Максимум 50 етажа'),
  totalEntrances: z.number().min(1, 'Трябва да има минимум 1 вход').max(10, 'Максимум 10 входа'),
  totalApartments: z.number().min(0).optional(),
  managerId: z.string().optional(),
})

type BuildingFormData = z.infer<typeof buildingSchema>

export function BuildingForm() {
  const navigate = useNavigate()
  const { buildingId } = useParams<{ buildingId: string }>()
  const { buildings, createBuilding, updateBuilding, users } = useData()
  const isEditing = !!buildingId

  const building = buildings.find(b => b.id === buildingId)
  const managers = users.filter(u => u.role === 'property_manager' || u.role === 'system_admin')

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BuildingFormData>({
    resolver: zodResolver(buildingSchema),
    defaultValues: {
      name: '',
      address: '',
      city: '',
      postalCode: '',
      totalFloors: 1,
      totalEntrances: 1,
      totalApartments: 0,
      managerId: '',
    },
  })

  useEffect(() => {
    if (building) {
      setValue('name', building.name)
      setValue('address', building.address)
      setValue('city', building.city)
      setValue('postalCode', building.postalCode)
      setValue('totalFloors', building.totalFloors)
      setValue('totalEntrances', building.totalEntrances)
      setValue('totalApartments', building.totalApartments)
      setValue('managerId', building.managerId || '')
    }
  }, [building, setValue])

  const onSubmit = async (data: BuildingFormData) => {
    try {
      if (isEditing) {
        await updateBuilding(buildingId!, data)
        toast({ title: 'Успешно', description: 'Сградата е актуализирана' })
      } else {
        await createBuilding({
          ...data,
          commonAreas: [],
        } as any)
        toast({ title: 'Успешно', description: 'Сградата е създадена' })
      }
      navigate('/buildings')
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
            {isEditing ? 'Редактиране на сграда' : 'Нова сграда'}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? 'Актуализирайте данните на сградата' : 'Попълнете информацията за новата сграда'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" aria-hidden="true" />
              Основна информация
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Име на сградата *</Label>
                <Input
                  id="name"
                  placeholder="напр. ЖК Младост 1, Блок 45"
                  {...register('name')}
                  aria-invalid={!!errors.name}
                />
                {errors.name && <p className="text-sm text-destructive" role="alert">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">Град *</Label>
                <Input
                  id="city"
                  placeholder="напр. София"
                  {...register('city')}
                  aria-invalid={!!errors.city}
                />
                {errors.city && <p className="text-sm text-destructive" role="alert">{errors.city.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="postalCode">Пощенски код *</Label>
                <Input
                  id="postalCode"
                  placeholder="1000"
                  {...register('postalCode')}
                  maxLength={4}
                  aria-invalid={!!errors.postalCode}
                />
                {errors.postalCode && <p className="text-sm text-destructive" role="alert">{errors.postalCode.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Адрес *</Label>
                <Input
                  id="address"
                  placeholder="напр. ул. Тодор Александров 15"
                  {...register('address')}
                  aria-invalid={!!errors.address}
                />
                {errors.address && <p className="text-sm text-destructive" role="alert">{errors.address.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="totalEntrances">Брой входа *</Label>
                <Input
                  id="totalEntrances"
                  type="number"
                  {...register('totalEntrances')}
                  aria-invalid={!!errors.totalEntrances}
                />
                {errors.totalEntrances && <p className="text-sm text-destructive" role="alert">{errors.totalEntrances.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="totalFloors">Брой етажи *</Label>
                <Input
                  id="totalFloors"
                  type="number"
                  {...register('totalFloors')}
                  aria-invalid={!!errors.totalFloors}
                />
                {errors.totalFloors && <p className="text-sm text-destructive" role="alert">{errors.totalFloors.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="totalApartments">Брой апартаменти</Label>
                <Input
                  id="totalApartments"
                  type="number"
                  {...register('totalApartments')}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" aria-hidden="true" />
              Управление
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="managerId">Управител</Label>
              <Select
                options={[
                  { value: '', label: '— Без управител —' },
                  ...managers.map(manager => ({ value: manager.id, label: `${manager.name} (${manager.email})` }))
                ]}
                placeholder="Изберете управител"
                onValueChange={value => setValue('managerId', value)}
              />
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