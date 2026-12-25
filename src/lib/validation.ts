import { z } from 'zod'
import { toCents } from './utils'

export const text = (message: string, min = 1) => z.string().trim().min(min, message)
export const optionalText = z.string().trim().transform((value) => value || undefined)
export const choice = (message = 'Направете избор') => z.string().min(1, message)
export const optionalChoice = z.string().transform((value) => value || undefined)
export const email = z.string().trim().toLowerCase().pipe(z.email('Невалиден имейл'))
export const optionalEmail = z.union([z.literal(''), email])
export const phone = z.string().trim().regex(/^\+?[\d\s()/-]{5,20}$/, 'Невалиден телефон')
export const optionalPhone = z.union([z.literal('').transform(() => undefined), phone])
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Изберете дата')
export const optionalDate = z.union([z.literal('').transform(() => undefined), date])
export const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Изберете месец')

/** Inputs hold text; the form gets a number. */
export const number = (min: number, max: number, message = `Въведете число от ${min} до ${max}`) =>
  z.coerce.number({ error: message }).min(min, message).max(max, message)
export const optionalNumber = (min: number, max: number, message?: string) => z.union([z.literal('').transform(() => undefined), number(min, max, message)])
export const integer = (min: number, max: number) => number(min, max).int('Въведете цяло число')

/** Typed in euros, stored in cents */
export const money = z.coerce.number({ error: 'Въведете сума' }).positive('Въведете сума над нула').max(10_000_000, 'Сумата е твърде голяма').transform(toCents)
export const optionalMoney = z.coerce.number({ error: 'Въведете сума' }).min(0, 'Сумата не може да е отрицателна').max(10_000_000, 'Сумата е твърде голяма').transform(toCents)

/** Cents to the text of a money field */
export const euros = (cents: number | undefined) => (cents === undefined ? '' : String(cents / 100))

export const newPassword = z.string().min(8, 'Паролата трябва да е поне 8 знака').max(72, 'Паролата е твърде дълга')
