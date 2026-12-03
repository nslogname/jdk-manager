import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import { useVersions } from './useVersions'
import { api, onDownloadProgress, onInstallExtract } from '../lib/tauri'
import type { JdkVersion } from '../lib/tauri'

vi.mock('../lib/tauri', () => ({
  api: {
    listVersions: vi.fn().mockResolvedValue([]),
    refreshVersions: vi.fn().mockResolvedValue([]),
    installJdk: vi.fn().mockResolvedValue(undefined),
    uninstallJdk: vi.fn().mockResolvedValue(undefined),
    cancelInstall: vi.fn().mockResolvedValue(undefined),
  },
  onDownloadProgress: vi.fn().mockResolvedValue(() => {}),
  onInstallExtract: vi.fn().mockResolvedValue(() => {}),
}))

const m = api as unknown as Record<keyof typeof api, Mock>
const mockedOnDownloadProgress = onDownloadProgress as unknown as Mock
const mockedOnInstallExtract = onInstallExtract as unknown as Mock

const makeVersion = (version: string): JdkVersion => ({
  version,
  major: 21,
  source: 'openjdk',
  isLts: true,
  downloadUrl: `https://example.com/${version}.tar.gz`,
  checksum: 'abc123',
  filename: `${version}.tar.gz`,
})

describe('useVersions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    m.listVersions.mockResolvedValue([])
    m.refreshVersions.mockResolvedValue([])
    m.installJdk.mockResolvedValue(undefined)
    m.uninstallJdk.mockResolvedValue(undefined)
    m.cancelInstall.mockResolvedValue(undefined)
    mockedOnDownloadProgress.mockResolvedValue(() => {})
    mockedOnInstallExtract.mockResolvedValue(() => {})
  })

  it('loads versions via listVersions then refreshVersions on mount', async () => {
    const staleVersions = [makeVersion('21.0.1')]
    const freshVersions = [makeVersion('21.0.1'), makeVersion('21.0.2')]

    m.listVersions.mockResolvedValue(staleVersions)
    m.refreshVersions.mockResolvedValue(freshVersions)

    const { result } = renderHook(() => useVersions('openjdk'))

    expect(result.current.loading).toBe(true)

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    await waitFor(() => {
      expect(result.current.refreshing).toBe(false)
    })

    expect(m.listVersions).toHaveBeenCalledWith('openjdk')
    expect(m.refreshVersions).toHaveBeenCalledWith('openjdk')
    expect(result.current.versions).toEqual(freshVersions)
  })

  it('install sets progress to downloading then done', async () => {
    const version = makeVersion('21.0.1')

    const { result } = renderHook(() => useVersions('openjdk'))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    await act(async () => {
      await result.current.install(version)
    })

    expect(m.installJdk).toHaveBeenCalledWith(version)
    expect(result.current.progress['21.0.1'].status).toBe('done')
  })

  it('uninstall calls api.uninstallJdk and clears progress entry', async () => {
    const version = makeVersion('21.0.1')

    const { result } = renderHook(() => useVersions('openjdk'))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // First install to set a progress entry
    await act(async () => {
      await result.current.install(version)
    })

    expect(result.current.progress['21.0.1']).toBeDefined()

    // Then uninstall
    await act(async () => {
      await result.current.uninstall('21.0.1')
    })

    expect(m.uninstallJdk).toHaveBeenCalledWith('21.0.1')
    expect(result.current.progress['21.0.1']).toBeUndefined()
  })
})
