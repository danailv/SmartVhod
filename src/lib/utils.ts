import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('bg-BG', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount / 100)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('bg-BG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('bg-BG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function formatDateLong(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('bg-BG', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('bg-BG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function parseDate(dateString: string): Date {
  return new Date(dateString)
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date)
  result.setMonth(result.getMonth() + months)
  return result
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59)
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0
  return Math.round((value / total) * 10000) / 100
}

export function roundToCents(amount: number): number {
  return Math.round(amount)
}

export function splitAmount(amount: number, parts: number[]): number[] {
  const totalParts = parts.reduce((sum, p) => sum + p, 0)
  if (totalParts === 0) return parts.map(() => 0)

  const results: number[] = []
  let remainder = amount

  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i] ?? 0
    const share = Math.round((amount * part) / totalParts)
    results.push(share)
    remainder -= share
  }
  results.push(remainder)

  return results
}

export function safeSplitAmount(amount: number, parts: (number | undefined)[]): number[] {
  const validParts = parts.filter((p): p is number => p !== undefined)
  const totalParts = validParts.reduce((sum, p) => sum + p, 0)
  if (totalParts === 0) return parts.map(() => 0)

  const results: number[] = []
  let remainder = amount

  for (let i = 0; i < validParts.length - 1; i++) {
    const part = validParts[i] ?? 0
    const share = Math.round((amount * part) / totalParts)
    results.push(share)
    remainder -= share
  }
  results.push(remainder)

  return results
}