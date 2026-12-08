import { vi, describe, it, expect, beforeEach } from 'vitest'

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}))

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(),
}))

import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { api, onDownloadProgress, onInstallExtract } from './tauri'

describe('tauri api', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('exports api object with all 25 methods', () => {
    expect(typeof api.listVersions).toBe('function')
    expect(typeof api.refreshVersions).toBe('function')
    expect(typeof api.listInstalled).toBe('function')
    expect(typeof api.installJdk).toBe('function')
    expect(typeof api.uninstallJdk).toBe('function')
    expect(typeof api.getGlobal).toBe('function')
    expect(typeof api.setGlobal).toBe('function')
    expect(typeof api.setProject).toBe('function')
    expect(typeof api.getShimStatus).toBe('function')
    expect(typeof api.getShimInPath).toBe('function')
    expect(typeof api.getPathExportLine).toBe('function')
    expect(typeof api.installShimFiles).toBe('function')
    expect(typeof api.getInstallDir).toBe('function')
    expect(typeof api.setInstallDir).toBe('function')
    expect(typeof api.listProjects).toBe('function')
    expect(typeof api.addProject).toBe('function')
    expect(typeof api.removeProject).toBe('function')
    expect(typeof api.setProjectJdk).toBe('function')
    expect(typeof api.cancelInstall).toBe('function')
    expect(typeof api.getCloseBehavior).toBe('function')
    expect(typeof api.setCloseBehavior).toBe('function')
    expect(typeof api.syncTrayMenu).toBe('function')
    expect(typeof api.getAppVersion).toBe('function')
    expect(typeof api.checkUpdate).toBe('function')
    expect(typeof api.openReleasePage).toBe('function')
  })

  it('exports event listeners as functions', () => {
    expect(typeof onDownloadProgress).toBe('function')
    expect(typeof onInstallExtract).toBe('function')
  })

  it('api has exactly 25 methods', () => {
    expect(Object.keys(api)).toHaveLength(25)
  })

  it('listVersions calls invoke with correct command and args', async () => {
    vi.mocked(invoke).mockResolvedValueOnce([])
    await api.listVersions('openjdk')
    expect(invoke).toHaveBeenCalledWith('list_versions', { source: 'openjdk' })
  })

  it('refreshVersions calls invoke with correct command and args', async () => {
    vi.mocked(invoke).mockResolvedValueOnce([])
    await api.refreshVersions('corretto')
    expect(invoke).toHaveBeenCalledWith('refresh_versions', { source: 'corretto' })
  })

  it('listInstalled calls invoke with correct command', async () => {
    vi.mocked(invoke).mockResolvedValueOnce([])
    await api.listInstalled()
    expect(invoke).toHaveBeenCalledWith('list_installed')
  })

  it('installJdk calls invoke with correct command and args', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined)
    const version = {
      version: '21.0.1',
      major: 21,
      source: 'openjdk' as const,
      isLts: true,
      downloadUrl: 'https://example.com/jdk.tar.gz',
      checksum: 'abc123',
      filename: 'jdk.tar.gz',
    }
    await api.installJdk(version)
    expect(invoke).toHaveBeenCalledWith('install_jdk', { version })
  })

  it('uninstallJdk calls invoke with correct command and args', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined)
    await api.uninstallJdk('21.0.1')
    expect(invoke).toHaveBeenCalledWith('uninstall_jdk', { version: '21.0.1' })
  })

  it('getGlobal calls invoke with correct command', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(null)
    await api.getGlobal()
    expect(invoke).toHaveBeenCalledWith('get_global')
  })

  it('setGlobal calls invoke with correct command and args', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined)
    await api.setGlobal('21.0.1')
    expect(invoke).toHaveBeenCalledWith('set_global', { version: '21.0.1' })
  })

  it('setProject calls invoke with correct command and args', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined)
    await api.setProject('/home/user/project', '21.0.1')
    expect(invoke).toHaveBeenCalledWith('set_project', { dir: '/home/user/project', version: '21.0.1' })
  })

  it('getShimStatus calls invoke with correct command', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(true)
    await api.getShimStatus()
    expect(invoke).toHaveBeenCalledWith('get_shim_status')
  })

  it('getPathExportLine calls invoke with correct command', async () => {
    vi.mocked(invoke).mockResolvedValueOnce('export PATH=...')
    await api.getPathExportLine()
    expect(invoke).toHaveBeenCalledWith('get_path_export_line')
  })

  it('installShimFiles calls invoke with correct command', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined)
    await api.installShimFiles()
    expect(invoke).toHaveBeenCalledWith('install_shim_files')
  })

  it('onDownloadProgress calls listen with correct event name', async () => {
    vi.mocked(listen).mockResolvedValueOnce(() => {})
    const cb = vi.fn()
    const unlisten = await onDownloadProgress(cb)
    expect(listen).toHaveBeenCalledWith('download-progress', expect.any(Function))
    expect(typeof unlisten).toBe('function')
  })
})
