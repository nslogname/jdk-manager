/**
 * useConfig — manages app-level configuration (custom install directory, close behavior, etc.).
 * Persists via Rust commands that read/write ~/.jdkm/config.json.
 */
import { useState, useCallback, useEffect } from 'react'
import { open } from '@tauri-apps/plugin-dialog'
import { api } from '../lib/tauri'

export type CloseBehavior = 'quit' | 'tray'

export interface ConfigState {
  installDir: string | null
  closeBehavior: CloseBehavior
  loading: boolean
  setInstallDir: (dir: string | null) => Promise<void>
  pickAndSetDir: () => Promise<void>
  setCloseBehavior: (behavior: CloseBehavior) => Promise<void>
}

export function useConfig(): ConfigState {
  const [installDir, setInstallDirState] = useState<string | null>(null)
  const [closeBehavior, setCloseBehaviorState] = useState<CloseBehavior>('quit')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.getInstallDir(), api.getCloseBehavior()]).then(([dir, behavior]) => {
      setInstallDirState(dir)
      setCloseBehaviorState((behavior as CloseBehavior) ?? 'quit')
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const setInstallDir = useCallback(async (dir: string | null) => {
    await api.setInstallDir(dir)
    setInstallDirState(dir)
  }, [])

  const pickAndSetDir = useCallback(async () => {
    const result = await open({ directory: true, multiple: false }) as string | null
    if (result) {
      await setInstallDir(result)
    }
  }, [setInstallDir])

  const setCloseBehavior = useCallback(async (behavior: CloseBehavior) => {
    await api.setCloseBehavior(behavior)
    setCloseBehaviorState(behavior)
  }, [])

  return { installDir, closeBehavior, loading, setInstallDir, pickAndSetDir, setCloseBehavior }
}
