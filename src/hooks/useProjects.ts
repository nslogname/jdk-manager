/**
 * useProjects — manages the list of project-JDK associations.
 * Persists via Rust commands that read/write ~/.jdkm/projects.json.
 */
import { useState, useCallback, useEffect } from 'react'
import { open } from '@tauri-apps/plugin-dialog'
import { api } from '../lib/tauri'
import type { ProjectEntry } from '../lib/tauri'

export interface ProjectsState {
  projects: ProjectEntry[]
  loading: boolean
  error: string | null
  addProject: (path: string) => Promise<void>
  removeProject: (path: string) => Promise<void>
  setProjectJdk: (path: string, version: string | null, source: string | null) => Promise<void>
  pickAndAddProject: () => Promise<void>
  refresh: () => Promise<void>
}

export function useProjects(): ProjectsState {
  const [projects, setProjects] = useState<ProjectEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await api.listProjects()
      setProjects(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const addProject = useCallback(async (path: string) => {
    await api.addProject(path)
    await refresh()
  }, [refresh])

  const removeProject = useCallback(async (path: string) => {
    await api.removeProject(path)
    await refresh()
  }, [refresh])

  const setProjectJdk = useCallback(async (path: string, version: string | null, source: string | null) => {
    await api.setProjectJdk(path, version, source)
    await refresh()
  }, [refresh])

  const pickAndAddProject = useCallback(async () => {
    const result = await open({ directory: true, multiple: false }) as string | null
    if (result) {
      await addProject(result)
    }
  }, [addProject])

  return { projects, loading, error, addProject, removeProject, setProjectJdk, pickAndAddProject, refresh }
}
