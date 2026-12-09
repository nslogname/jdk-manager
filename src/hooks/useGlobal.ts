import { useState, useEffect, useCallback } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { api } from '../lib/tauri'
import type { InstalledJdk } from '../lib/tauri'

export type Theme = 'dark' | 'light'

export interface GlobalState {
  globalVersion: string | null
  installed: InstalledJdk[]
  shimInstalled: boolean
  shimInPath: boolean
  pathExportLine: string
  theme: Theme
  loading: boolean
  setGlobalVersion: (version: string) => Promise<void>
  installShim: () => Promise<void>
  setTheme: (theme: Theme) => void
  refresh: () => Promise<void>
}

const THEME_KEY = 'jdkm-theme'

function getStoredTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY)
  if (stored === 'light') return stored
  return 'dark'
}

export function useGlobal(): GlobalState {
  const [globalVersion, setGlobalVersionState] = useState<string | null>(null)
  const [installed, setInstalled] = useState<InstalledJdk[]>([])
  const [shimInstalled, setShimInstalled] = useState(false)
  const [shimInPath, setShimInPath] = useState(false)
  const [pathExportLine, setPathExportLine] = useState('')
  const [theme, setThemeState] = useState<Theme>(getStoredTheme)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [ver, installedList, shimOk, inPath, exportLine] = await Promise.all([
        api.getGlobal(),
        api.listInstalled(),
        api.getShimStatus(),
        api.getShimInPath(),
        api.getPathExportLine(),
      ])
      setGlobalVersionState(ver)
      setInstalled(installedList)
      setShimInstalled(shimOk)
      setShimInPath(inPath)
      setPathExportLine(exportLine)
      api.syncTrayMenu().catch(() => {})
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_KEY, theme)
    const windowTheme = theme === 'light' ? 'light' : 'dark'
    getCurrentWindow().setTheme(windowTheme).catch(console.error)
  }, [theme])

  const setGlobalVersion = useCallback(async (version: string) => {
    await api.setGlobal(version)
    setGlobalVersionState(version)
    await refresh()
  }, [refresh])

  const installShim = useCallback(async () => {
    try {
      await api.installShimFiles()
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[installShim] failed:', msg)
      throw e
    } finally {
      // Refresh even on failure: the shim may be installed while the PATH update failed.
      const [shimOk, inPath] = await Promise.all([api.getShimStatus(), api.getShimInPath()])
      setShimInstalled(shimOk)
      setShimInPath(inPath)
    }
  }, [])

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t)
  }, [])

  return {
    globalVersion,
    installed,
    shimInstalled,
    shimInPath,
    pathExportLine,
    theme,
    loading,
    setGlobalVersion,
    installShim,
    setTheme,
    refresh,
  }
}
