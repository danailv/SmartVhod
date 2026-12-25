import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const currencyFormat = new Intl.NumberFormat('bg-BG', { style: 'currency', currency: 'EUR' })
const dateFormat = new Intl.DateTimeFormat('bg-BG', { day: '2-digit', month: '2-digit', year: 'numeric' })
const dateTimeFormat = new Intl.DateTimeFormat('bg-BG', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
const periodFormat = new Intl.DateTimeFormat('bg-BG', { month: 'long', year: 'numeric' })
const monthFormat = new Intl.DateTimeFormat('bg-BG', { month: 'long' })

/** @param cents integer euro cents */
export function formatCurrency(cents: number): string {
  return currencyFormat.format(cents / 100)
}

/** Euros typed by a person to integer cents */
export function toCents(euros: number): number {
  return Math.round(euros * 100)
}

/** Date-only strings are read as local time, so they never shift by a day. */
export function parseDate(value: string): Date {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value)
}

function format(formatter: Intl.DateTimeFormat, value: string | undefined): string {
  if (!value) return '—'
  const date = parseDate(value)
  return Number.isNaN(date.getTime()) ? '—' : formatter.format(date)
}

export const formatDate = (value: string | undefined) => format(dateFormat, value)
export const formatDateTime = (value: string | undefined) => format(dateTimeFormat, value)
/** '2026-01' to 'януари 2026 г.' */
export const formatPeriod = (period: string) => format(periodFormat, `${period}-01`)
/** '2026-09' to 'сеп' (the built-in short form is only a number in Bulgarian) */
export const formatMonth = (period: string) => format(monthFormat, `${period}-01`).slice(0, 3)

export function formatPercent(value: number | undefined, digits = 2): string {
  if (value === undefined) return '—'
  return `${value.toLocaleString('bg-BG', { minimumFractionDigits: 0, maximumFractionDigits: digits })}%`
}

/** Local calendar date as YYYY-MM-DD (toISOString would give yesterday shortly after midnight) */
export function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`
}

/** The date in Bulgaria, also on the server, whose clock runs in UTC. Swedish format is YYYY-MM-DD. */
const sofiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Sofia', year: 'numeric', month: '2-digit', day: '2-digit' })
export const today = () => sofiaDate.format(new Date())
export const currentPeriod = () => today().slice(0, 7)

/** The last `count` periods, oldest first */
export function lastPeriods(count: number): string[] {
  const now = new Date()
  return Array.from({ length: count }, (_, i) =>
    toDateString(new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1)).slice(0, 7)
  )
}

export function endOfPeriod(period: string): string {
  const [year = 0, month = 1] = period.split('-').map(Number)
  return toDateString(new Date(year, month, 0))
}

export function nextPeriod(period: string): string {
  const [year = 0, month = 1] = period.split('-').map(Number)
  return toDateString(new Date(year, month, 1)).slice(0, 7)
}

export function generateId(): string {
  // randomUUID needs https, so keep a fallback for http previews on a local network
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

export function sum<T>(items: Iterable<T>, value: (item: T) => number): number {
  let total = 0
  for (const item of items) total += value(item)
  return total
}

/** Splits cents by weight. Leftover cents go to the largest remainders, so the parts always add up. */
export function splitAmount(amount: number, weights: number[]): number[] {
  const totalWeight = sum(weights, (w) => w)
  if (totalWeight <= 0) return weights.map(() => 0)
  const exact = weights.map((w) => (amount * w) / totalWeight)
  const parts = exact.map(Math.floor)
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
  let left = amount - sum(parts, (p) => p)
  for (const { index } of order) {
    if (left <= 0) break
    parts[index] = (parts[index] ?? 0) + 1
    left--
  }
  return parts
}

export function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const needle = query.trim().toLowerCase()
  return !needle || fields.some((field) => field?.toLowerCase().includes(needle))
}

export const byNumber = (a: { number: string }, b: { number: string }) =>
  a.number.localeCompare(b.number, 'bg', { numeric: true })
