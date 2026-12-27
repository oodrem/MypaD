import { createBrowserDevPlatform } from './browser-dev'
import { createTauriPlatform } from './tauri'
import type { Platform } from './types'

export * from './types'

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export function createPlatform(): Platform {
  return isTauriRuntime() ? createTauriPlatform() : createBrowserDevPlatform()
}
