import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'smartvhod-theme'
const listeners = new Set<() => void>()
const isDark = () => document.documentElement.classList.contains('dark')

function setDark(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light')
  listeners.forEach((listener) => listener())
}

export function useTheme() {
  const dark = useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, isDark)
  return { dark, setDark }
}
