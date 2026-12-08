/**
 * useUpdate — checks the latest GitHub release once on mount (silently) and on demand.
 * Notify-only: a newer version opens the release page for a manual download.
 */
import { useState, useEffect, useCallback } from 'react'
import { api, type UpdateInfo } from '../lib/tauri'

export interface UpdateState {
  /** Running app version, null until loaded */
  currentVersion: string | null
  /** Result of the last successful check, null before the first one */
  info: UpdateInfo | null
  /** Whether a check is in flight */
  checking: boolean
  /** Error of the last check, null when it succeeded */
  error: string | null
  /** Run an update check now */
  check: () => Promise<void>
  /** Open the latest release page in the browser */
  openReleasePage: () => Promise<void>
}

export function useUpdate(): UpdateState {
  const [currentVersion, setCurrentVersion] = useState<string | null>(null)
  const [info, setInfo] = useState<UpdateInfo | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const check = useCallback(async () => {
    setChecking(true)
    setError(null)
    try {
      setInfo(await api.checkUpdate())
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[checkUpdate] failed:', msg)
      setError(msg)
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    api.getAppVersion().then(setCurrentVersion, e => console.error('[getAppVersion] failed:', e))
    check()
  }, [check])

  const openReleasePage = useCallback(() => api.openReleasePage(), [])

  return { currentVersion, info, checking, error, check, openReleasePage }
}
