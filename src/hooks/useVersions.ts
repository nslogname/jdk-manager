import { useState, useEffect, useCallback, useRef } from 'react'
import { api, onDownloadProgress } from '../lib/tauri'
import type { JdkVersion, JdkSource, DownloadProgress } from '../lib/tauri'

export type InstallStatus = 'idle' | 'downloading' | 'done' | 'error'

export interface VersionProgress {
  status: InstallStatus
  downloaded: number
  total: number
}

export interface VersionsState {
  versions: JdkVersion[]
  loading: boolean
  refreshing: boolean
  error: string | null
  /** Keyed by version string */
  progress: Record<string, VersionProgress>
  refresh: () => Promise<void>
  install: (version: JdkVersion) => Promise<void>
  uninstall: (version: string) => Promise<void>
}

export function useVersions(source: JdkSource): VersionsState {
  const [versions, setVersions] = useState<JdkVersion[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [progress, setProgress] = useState<Record<string, VersionProgress>>({})
  const [error, setError] = useState<string | null>(null)
  const unlistenRef = useRef<(() => void) | null>(null)

  // Set up download progress listener once
  useEffect(() => {
    let cancelled = false

    onDownloadProgress((p: DownloadProgress) => {
      if (cancelled) return
      setProgress((prev) => ({
        ...prev,
        [p.version]: {
          status: p.downloaded >= p.total ? 'done' : 'downloading',
          downloaded: p.downloaded,
          total: p.total,
        },
      }))
    }).then((unlisten) => {
      if (cancelled) {
        unlisten()
      } else {
        unlistenRef.current = unlisten
      }
    })

    return () => {
      cancelled = true
      unlistenRef.current?.()
      unlistenRef.current = null
    }
  }, [])

  // SWR: load stale data first, then refresh in background
  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        // listVersions returns cached data immediately (stale)
        const stale = await api.listVersions(source)
        if (!cancelled) {
          setVersions(stale)
          setLoading(false)
        }

        // Then refresh in background
        if (!cancelled) setRefreshing(true)
        const fresh = await api.refreshVersions(source)
        if (!cancelled) {
          setVersions(fresh)
        }
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : String(e)
          setError(msg)
          console.error('[useVersions] load failed:', msg)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [source])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const fresh = await api.refreshVersions(source)
      setVersions(fresh)
    } finally {
      setRefreshing(false)
    }
  }, [source])

  const install = useCallback(async (version: JdkVersion) => {
    setProgress((prev) => ({
      ...prev,
      [version.version]: { status: 'downloading', downloaded: 0, total: 0 },
    }))
    try {
      await api.installJdk(version)
      setProgress((prev) => ({
        ...prev,
        [version.version]: {
          status: 'done',
          downloaded: prev[version.version]?.total ?? 0,
          total: prev[version.version]?.total ?? 0,
        },
      }))
    } catch (e) {
      setProgress((prev) => ({
        ...prev,
        [version.version]: { status: 'error', downloaded: 0, total: 0 },
      }))
      throw e
    }
  }, [])

  const uninstall = useCallback(async (version: string) => {
    await api.uninstallJdk(version)
    setProgress((prev) => {
      const next = { ...prev }
      delete next[version]
      return next
    })
  }, [])

  return { versions, loading, refreshing, error, progress, refresh, install, uninstall }
}
