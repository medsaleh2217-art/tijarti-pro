import { useEffect, useState } from 'react'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type InstallMode = 'hidden' | 'prompt' | 'ios-guide'

export function isStandaloneMode(matchStandalone: boolean, navigatorStandalone?: boolean): boolean {
  return Boolean(matchStandalone || navigatorStandalone === true)
}

export function isIOSUserAgent(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent)
}

export function resolveInstallMode({
  isInstalled,
  hasDeferredPrompt,
  isIOS,
}: {
  isInstalled: boolean
  hasDeferredPrompt: boolean
  isIOS: boolean
}): InstallMode {
  if (isInstalled) return 'hidden'
  if (hasDeferredPrompt) return 'prompt'
  if (isIOS) return 'ios-guide'
  return 'hidden'
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installedFlag = false
let listenersInitialized = false
const subscribers = new Set<() => void>()

function notifySubscribers() {
  subscribers.forEach((cb) => cb())
}

function readStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const matchStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  const navStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone
  return isStandaloneMode(matchStandalone, navStandalone)
}

export function initPWAInstallListeners() {
  if (typeof window === 'undefined' || listenersInitialized) return
  listenersInitialized = true
  installedFlag = readStandalone()

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notifySubscribers()
  })

  window.addEventListener('appinstalled', () => {
    installedFlag = true
    deferredPrompt = null
    notifySubscribers()
  })

  if (typeof window.matchMedia === 'function') {
    const mql = window.matchMedia('(display-mode: standalone)')
    const onChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        installedFlag = true
        deferredPrompt = null
        notifySubscribers()
      }
    }
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange)
    }
  }
}

export function usePWAInstall() {
  const [, setTick] = useState(0)

  useEffect(() => {
    initPWAInstallListeners()
    const onUpdate = () => setTick((t) => t + 1)
    subscribers.add(onUpdate)
    onUpdate()
    return () => {
      subscribers.delete(onUpdate)
    }
  }, [])

  const isInstalled = installedFlag || readStandalone()
  const isIOS = typeof navigator !== 'undefined' ? isIOSUserAgent(navigator.userAgent) : false
  const mode = resolveInstallMode({
    isInstalled,
    hasDeferredPrompt: Boolean(deferredPrompt),
    isIOS,
  })

  async function install(): Promise<boolean> {
    if (!deferredPrompt) return false
    const current = deferredPrompt
    await current.prompt()
    const { outcome } = await current.userChoice
    if (outcome === 'accepted') {
      installedFlag = true
      deferredPrompt = null
      notifySubscribers()
      return true
    }
    return false
  }

  return {
    mode,
    isInstallable: mode === 'prompt',
    isInstalled,
    isIOS,
    install,
  }
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return isOnline
}
