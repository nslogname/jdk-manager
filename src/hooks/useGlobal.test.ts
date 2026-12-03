import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import { useGlobal } from './useGlobal'
import { api } from '../lib/tauri'

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ setTheme: vi.fn().mockResolvedValue(undefined) }),
}))

vi.mock('../lib/tauri', () => ({
  api: {
    getGlobal: vi.fn().mockResolvedValue('21.0.1'),
    listInstalled: vi.fn().mockResolvedValue([]),
    getShimStatus: vi.fn().mockResolvedValue(true),
    getShimInPath: vi.fn().mockResolvedValue(true),
    getPathExportLine: vi.fn().mockResolvedValue('export PATH="~/.jdkm/bin:$PATH"'),
    setGlobal: vi.fn().mockResolvedValue(undefined),
    installShimFiles: vi.fn().mockResolvedValue(undefined),
    syncTrayMenu: vi.fn().mockResolvedValue(undefined),
  },
}))

const m = api as unknown as Record<keyof typeof api, Mock>

describe('useGlobal', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    vi.clearAllMocks()
    m.getGlobal.mockResolvedValue('21.0.1')
    m.listInstalled.mockResolvedValue([])
    m.getShimStatus.mockResolvedValue(true)
    m.getShimInPath.mockResolvedValue(true)
    m.getPathExportLine.mockResolvedValue('export PATH="~/.jdkm/bin:$PATH"')
    m.setGlobal.mockResolvedValue(undefined)
    m.installShimFiles.mockResolvedValue(undefined)
    m.syncTrayMenu.mockResolvedValue(undefined)
  })

  it('initializes with loading=true then loading=false after data loads', async () => {
    const { result } = renderHook(() => useGlobal())

    expect(result.current.loading).toBe(true)

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.globalVersion).toBe('21.0.1')
    expect(result.current.shimInstalled).toBe(true)
    expect(result.current.shimInPath).toBe(true)
    expect(result.current.pathExportLine).toBe('export PATH="~/.jdkm/bin:$PATH"')
  })

  it('setGlobalVersion calls api.setGlobal and updates state', async () => {
    const { result } = renderHook(() => useGlobal())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    m.getGlobal.mockResolvedValue('17.0.5')

    await act(async () => {
      await result.current.setGlobalVersion('17.0.5')
    })

    expect(m.setGlobal).toHaveBeenCalledWith('17.0.5')
    expect(result.current.globalVersion).toBe('17.0.5')
  })

  it('setTheme updates document.documentElement data-theme attribute', async () => {
    const { result } = renderHook(() => useGlobal())

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    act(() => {
      result.current.setTheme('light')
    })

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(result.current.theme).toBe('light')

    act(() => {
      result.current.setTheme('dark')
    })

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(result.current.theme).toBe('dark')
  })
})
