import { describe, expect, it } from 'vitest'
import { isIOSUserAgent, isStandaloneMode, resolveInstallMode } from '../lib/pwa'

describe('pwa helpers', () => {
  it('detects standalone mode from media query or navigator flag', () => {
    expect(isStandaloneMode(true, false)).toBe(true)
    expect(isStandaloneMode(false, true)).toBe(true)
    expect(isStandaloneMode(false, false)).toBe(false)
    expect(isStandaloneMode(false, undefined)).toBe(false)
  })

  it('detects iOS Safari user agents without misclassifying Android or desktop', () => {
    expect(
      isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'),
    ).toBe(true)
    expect(
      isIOSUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15'),
    ).toBe(true)
    expect(
      isIOSUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36'),
    ).toBe(false)
    expect(
      isIOSUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'),
    ).toBe(false)
  })

  it('resolves install mode cleanly based on installation state and platform', () => {
    expect(resolveInstallMode({ isInstalled: true, hasDeferredPrompt: true, isIOS: false })).toBe('hidden')
    expect(resolveInstallMode({ isInstalled: true, hasDeferredPrompt: false, isIOS: true })).toBe('hidden')
    expect(resolveInstallMode({ isInstalled: false, hasDeferredPrompt: true, isIOS: false })).toBe('prompt')
    expect(resolveInstallMode({ isInstalled: false, hasDeferredPrompt: false, isIOS: true })).toBe('ios-guide')
    expect(resolveInstallMode({ isInstalled: false, hasDeferredPrompt: false, isIOS: false })).toBe('hidden')
  })
})
