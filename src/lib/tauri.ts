import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

export type JdkSource = 'openjdk' | 'corretto'

export interface JdkVersion {
  version: string
  major: number
  source: JdkSource
  isLts: boolean
  downloadUrl: string
  checksum: string | null
  filename: string
}

export interface InstalledJdk {
  version: string
  source: JdkSource
  installedAt: string
  path: string
}

export interface DownloadProgress {
  version: string
  downloaded: number
  total: number
}

export const api = {
  listVersions: (source: JdkSource) => invoke<JdkVersion[]>('list_versions', { source }),
  refreshVersions: (source: JdkSource) => invoke<JdkVersion[]>('refresh_versions', { source }),
  listInstalled: () => invoke<InstalledJdk[]>('list_installed'),
  installJdk: (version: JdkVersion) => invoke<void>('install_jdk', { version }),
  uninstallJdk: (version: string) => invoke<void>('uninstall_jdk', { version }),
  getGlobal: () => invoke<string | null>('get_global'),
  setGlobal: (version: string) => invoke<void>('set_global', { version }),
  setProject: (dir: string, version: string) => invoke<void>('set_project', { dir, version }),
  getShimStatus: () => invoke<boolean>('get_shim_status'),
  getShimInPath: () => invoke<boolean>('get_shim_in_path'),
  getPathExportLine: () => invoke<string>('get_path_export_line'),
  installShimFiles: () => invoke<void>('install_shim_files'),
}

export function onDownloadProgress(cb: (progress: DownloadProgress) => void): Promise<() => void> {
  return listen<DownloadProgress>('download-progress', (event) => cb(event.payload))
}
