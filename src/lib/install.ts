import { useSyncExternalStore } from 'react'

/** Chrome offers to install the app. Other browsers do it only from their own menu. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

const HIDDEN_KEY = 'smartvhod-install-hidden'
let offer: InstallPrompt | undefined
let isHidden = localStorage.getItem(HIDDEN_KEY) === 'yes'
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((listener) => listener())

window.addEventListener('beforeinstallprompt', (event) => {
  // We show our own button instead of the browser's bar
  event.preventDefault()
  offer = event as InstallPrompt
  changed()
})
window.addEventListener('appinstalled', () => { offer = undefined; hideInstallHint() })

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Opened from the home screen and not in a browser tab */
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const isPhone = () => window.matchMedia('(pointer: coarse)').matches
/** iPads say they are Macs, but Macs have no touch screen */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

export const useInstallOffer = () => useSyncExternalStore(subscribe, () => offer)
export const useInstallHintHidden = () => useSyncExternalStore(subscribe, () => isHidden)

export function hideInstallHint() {
  isHidden = true
  localStorage.setItem(HIDDEN_KEY, 'yes')
  changed()
}

export async function install() {
  const current = offer
  // An offer can be used only once
  offer = undefined
  await current?.prompt()
  changed()
}
