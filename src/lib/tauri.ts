import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getVersion } from '@tauri-apps/api/app'

export type JdkSource = 'openjdk' | 'corretto' | 'zulu' | 'liberica' | 'semeru' | 'microsoft'

/** Ordered list of all available JDK sources */
export const JDK_SOURCES: JdkSource[] = [
  'openjdk',
  'corretto',
  'zulu',
  'liberica',
  'semeru',
  'microsoft',
]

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


export interface ProjectEntry {
  path: string
  jdkVersion: string | null
  jdkSource: string | null
}
export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  hasUpdate: boolean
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
  getInstallDir: () => invoke<string | null>('get_install_dir'),
  setInstallDir: (dir: string | null) => invoke<void>('set_install_dir', { dir }),
  listProjects: () => invoke<ProjectEntry[]>('list_projects'),
  addProject: (path: string) => invoke<void>('add_project', { path }),
  removeProject: (path: string) => invoke<void>('remove_project', { path }),
  setProjectJdk: (path: string, version: string | null, source: string | null) => invoke<void>('set_project_jdk', { path, version, source }),
  cancelInstall: (version: string) => invoke<void>('cancel_install', { version }),
  getCloseBehavior: () => invoke<string>('get_close_behavior'),
  setCloseBehavior: (behavior: 'quit' | 'tray') => invoke<void>('set_close_behavior', { behavior }),
  syncTrayMenu: () => invoke<void>('sync_tray_menu'),
  getAppVersion: () => getVersion(),
  checkUpdate: () => invoke<UpdateInfo>('check_update'),
  openReleasePage: () => invoke<void>('open_release_page'),
}

export function onDownloadProgress(cb: (progress: DownloadProgress) => void): Promise<() => void> {
  return listen<DownloadProgress>('download-progress', (event) => cb(event.payload))
}

export interface InstallPhase {
  version: string
}

export function onInstallExtract(cb: (phase: InstallPhase) => void): Promise<() => void> {
  return listen<InstallPhase>('install-extract', (event) => cb(event.payload))
}
