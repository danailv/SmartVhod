import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Save, Users, Mail, Phone, Building2, X, Plus, Trash2 } from 'lucide-react'
import { useData } from '../contexts/DataContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../components/ui/card'
import { Select } from '../components/ui/select'
import { toast } from '../components/ui/use-toast'
import { z } from 'zod'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Apartment, Building, Owner } from '../types/entities'
import type { SubmitHandler } from 'react-hook-form'

const ownershipSchema = z.object({
  apartmentId: z.string().min(1, 'Изберете апартамент'),
  idealParts: z.number().min(1, 'Идеални части трябва да са поне 1'),
  startDate: z.string().min(1, 'Изберете начална дата'),
  endDate: z.string().optional(),
  acquisitionType: z.enum(['purchase', 'inheritance', 'donation', 'other']),
  documentNumber: z.string().optional(),
  isActive: z.boolean(),
})

type OwnershipFormData = z.infer<typeof ownershipSchema>

const ownerSchema = z.object({
  firstName: z.string().min(1, 'Първото име е задължително'),
  lastName: z.string().min(1, 'Фамилията е задължителна'),
  email: z.string().email('Невалиден имейл адрес').optional().or(z.literal('')),
  phone: z.string().min(1, 'Телефонът е задължителен'),
  address: z.string().optional(),
  idNumber: z.string().optional(),
  vatNumber: z.string().optional(),
  isCompany: z.boolean(),
  companyName: z.string().optional(),
  ownerships: z.array(ownershipSchema).min(1, 'Трябва да имате поне едно притежание'),
})

type OwnerFormData = z.infer<typeof ownerSchema>

export function OwnerForm() {
  const navigate = useNavigate()
  const { ownerId } = useParams<{ ownerId: string }>()
  const { owners, buildings, apartments, createOwner, updateOwner } = useData()
  const isEditing = !!ownerId

  const owner = owners.find(o => o.id === ownerId)
  const [availableApartments, setAvailableApartments] = useState<Apartment[]>([])

  useEffect(() => {
    if (owner) {
      // Filter apartments that belong to buildings where this owner has ownerships
      const buildingIds = owner.ownerships.map(o => o.buildingId)
      setAvailableApartments(apartments.filter(a => buildingIds.includes(a.buildingId)))
    } else {
      setAvailableApartments(apartments)
    }
  }, [owner, apartments])

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
    control,
  } = useForm<OwnerFormData>({
    resolver: zodResolver(ownerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      address: '',
      idNumber: '',
      vatNumber: '',
      isCompany: false,
      companyName: '',
      ownerships: [{ apartmentId: '', idealParts: 1, startDate: new Date().toISOString().split('T')[0], endDate: '', acquisitionType: 'purchase', documentNumber: '', isActive: true }],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'ownerships' })

  useEffect(() => {
    if (owner) {
      setValue('firstName', owner.firstName)
      setValue('lastName', owner.lastName)
      setValue('email', owner.email || '')
      setValue('phone', owner.phone)
      setValue('address', owner.address || '')
      setValue('idNumber', owner.idNumber || '')
      setValue('vatNumber', owner.vatNumber || '')
      setValue('isCompany', owner.isCompany)
      setValue('companyName', owner.companyName || '')
      setValue('ownerships', owner.ownerships.map(o => ({
        apartmentId: o.apartmentId,
        idealParts: o.idealParts,
        startDate: o.startDate?.split('T')[0] || new Date().toISOString().split('T')[0] || '',
        endDate: o.endDate?.split('T')[0] || '',
        acquisitionType: o.acquisitionType,
        documentNumber: o.documentNumber || '',
        isActive: o.isActive,
      })))
    }
  }, [owner, setValue])

  useEffect(() => {
    if (owner?.isCompany) {
      const errors = watch('companyName')
      // Company name validation would be handled by the schema
    }
  }, [owner, watch])

  const onSubmit: SubmitHandler<OwnerFormData> = async (data: OwnerFormData) => {
    try {
      const ownerships = data.ownerships.map((o, index) => ({
        ...o,
        id: owner?.ownerships[index]?.id || crypto.randomUUID(),
        ownerId: ownerId || crypto.randomUUID(),
        createdAt: owner?.ownerships[index]?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }))

      const ownerData = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email || '',
        phone: data.phone,
        address: data.address || '',
        idNumber: data.idNumber || '',
        vatNumber: data.vatNumber || '',
        isCompany: data.isCompany,
        companyName: data.companyName || '',
        ownerships,
      }

      if (isEditing) {
        await updateOwner(ownerId!, ownerData as any)
        toast({ title: 'Успешно', description: 'Собственикът е актуализиран' })
      } else {
        await createOwner(ownerData as any)
        toast({ title: 'Успешно', description: 'Собственикът е създаден' })
      }
      navigate('/owners')
    } catch (error) {
      toast({ title: 'Грешка', description: error instanceof Error ? error.message : 'Неуспешно запазване', variant: 'destructive' })
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isEditing ? 'Редактиране на собственик' : 'Нов собственик'}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? 'Актуализирайте данните на собственика' : 'Попълнете информацията за новия собственик'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" aria-hidden="true" />
              Лични данни
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">Първо име *</Label>
                <Input
                  id="firstName"
                  placeholder="Иван"
                  {...register('firstName')}
                  aria-invalid={!!errors.firstName}
                />
                {errors.firstName && <p className="text-sm text-destructive" role="alert">{errors.firstName.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Фамилия *</Label>
                <Input
                  id="lastName"
                  placeholder="Петров"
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
                    placeholder="ivan@email.com"
                    {...register('email')}
                    className="pl-10"
                    aria-invalid={!!errors.email}
                  />
                </div>
                {errors.email && <p className="text-sm text-destructive" role="alert">{errors.email.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Адрес за кореспонденция</Label>
              <Input
                id="address"
                placeholder="ул. Примерна 10, София 1000"
                {...register('address')}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="idNumber">ЕГН / ЛНЧ</Label>
                <Input
                  id="idNumber"
                  placeholder="10 цифри"
                  {...register('idNumber')}
                  maxLength={10}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vatNumber">ДДС номер (ЕИК/Булстат)</Label>
                <Input
                  id="vatNumber"
                  placeholder="9-13 цифри"
                  {...register('vatNumber')}
                  maxLength={13}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="isCompany" className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    id="isCompany"
                    {...register('isCompany')}
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  Представител на фирма
                </Label>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="companyName">Име на фирма</Label>
              <Input
                id="companyName"
                placeholder='ООО "Пример"'
                {...register('companyName')}
                disabled={!watch('isCompany')}
              />
            </div>
          </CardContent>
        </Card>

        {/* Ownerships */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" aria-hidden="true" />
              Притежания
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ apartmentId: '', idealParts: 1, startDate: new Date().toISOString().split('T')[0] || '', endDate: '', acquisitionType: 'purchase', documentNumber: '', isActive: true })}
            >
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Добави притежание
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Притежание #{index + 1}</h4>
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(index)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor={`ownerships.${index}.apartmentId`}>Апартамент *</Label>
                    <Select
                      options={availableApartments.map(a => ({
                        value: a.id,
                        label: a.buildingId ? `${buildings.find(b => b.id === a.buildingId)?.name || 'Сграда'} - ${a.number}` : a.number
                      }))}
                      placeholder="Изберете апартамент"
                      onValueChange={value => setValue(`ownerships.${index}.apartmentId`, value)}
                      error={errors.ownerships?.[index]?.apartmentId?.message}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`ownerships.${index}.idealParts`}>Идеални части *</Label>
                    <Input
                      id={`ownerships.${index}.idealParts`}
                      type="number"
                      min="1"
                      step="1"
                      {...register(`ownerships.${index}.idealParts`, { valueAsNumber: true })}
                    />
                    {errors.ownerships?.[index]?.idealParts && <p className="text-sm text-destructive" role="alert">{errors.ownerships[index].idealParts.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`ownerships.${index}.startDate`}>Начална дата *</Label>
                    <Input
                      id={`ownerships.${index}.startDate`}
                      type="date"
                      {...register(`ownerships.${index}.startDate`)}
                    />
                    {errors.ownerships?.[index]?.startDate && <p className="text-sm text-destructive" role="alert">{errors.ownerships[index].startDate.message}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`ownerships.${index}.endDate`}>Крайна дата</Label>
                    <Input
                      id={`ownerships.${index}.endDate`}
                      type="date"
                      {...register(`ownerships.${index}.endDate`)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor={`ownerships.${index}.acquisitionType`}>Начин на придобиване *</Label>
                    <Select
                      options={[
                        { value: 'purchase', label: 'Покупка' },
                        { value: 'inheritance', label: 'Наследство' },
                        { value: 'donation', label: 'Дарение' },
                        { value: 'other', label: 'Друго' },
                      ]}
                      placeholder="Изберете"
                      onValueChange={value => setValue(`ownerships.${index}.acquisitionType`, value as any)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`ownerships.${index}.documentNumber`}>Номер на документ</Label>
                    <Input
                      id={`ownerships.${index}.documentNumber`}
                      placeholder="Номер на акт/договор"
                      {...register(`ownerships.${index}.documentNumber`)}
                    />
                  </div>

                  <div className="space-y-2 flex items-end">
                    <Label htmlFor={`ownerships.${index}.isActive`} className="flex items-center gap-2 cursor-pointer mb-0">
                      <input
                        type="checkbox"
                        id={`ownerships.${index}.isActive`}
                        {...register(`ownerships.${index}.isActive`)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                      />
                      Активно
                    </Label>
                  </div>
                </div>
              </div>
            ))}

            {errors.ownerships && <p className="text-sm text-destructive" role="alert">{errors.ownerships.message}</p>}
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