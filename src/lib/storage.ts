import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

const KEY = 'gagyebu.v1'

function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

/**
 * 안드로이드에서는 네이티브 저장소(SharedPreferences)를 정본으로 쓴다.
 * 웹뷰 캐시를 비워도 데이터가 남고, localStorage 는 예비 사본으로 함께 둔다.
 */
export async function loadRaw(): Promise<string | null> {
  if (isNative()) {
    try {
      const { value } = await Preferences.get({ key: KEY })
      if (value) return value
    } catch {
      /* 예비 사본으로 넘어간다 */
    }
  }
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export async function saveRaw(json: string): Promise<void> {
  if (isNative()) {
    try {
      await Preferences.set({ key: KEY, value: json })
    } catch {
      /* 예비 사본만이라도 남긴다 */
    }
  }
  try {
    localStorage.setItem(KEY, json)
  } catch {
    /* 용량 초과 등 — 네이티브 저장소가 정본이므로 치명적이지 않다 */
  }
}

export async function clearRaw(): Promise<void> {
  if (isNative()) {
    try {
      await Preferences.remove({ key: KEY })
    } catch {
      /* 무시 */
    }
  }
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* 무시 */
  }
}
