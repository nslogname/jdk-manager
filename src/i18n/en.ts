/** English */
import type { TranslationKeys } from './zh'

const en: TranslationKeys = {
  common: {
    copy: 'Copy',
    copied: 'Copied',
  },

  statusBar: {
    globalJdk: 'Global JDK',
    notSet: 'Not set',
    shimNotInstalled: 'Shim not installed:',
    installShim: 'Install shim',
    addToPath: 'Add to PATH to activate:',
    addToPathAuto: 'Add automatically',
    themeDark: 'Dark',
    themeLight: 'Light',
    langZh: '中文',
    langEn: 'English',
  },

  versionList: {
    sourceOpenjdk: 'OpenJDK (Temurin)',
    sourceCorretto: 'Amazon Corretto',
    sourceZulu: 'Azul Zulu',
    sourceLiberica: 'Liberica',
    sourceSemeru: 'IBM Semeru',
    sourceMicrosoft: 'Microsoft OpenJDK',
    filterAll: 'All',
    filterLts: 'LTS',
    filterInstalled: 'Installed',
    loading: 'Loading…',
    noVersions: 'No versions available',
    refresh: 'Refresh',
    hasUpdate: 'Update Available',
    upgrade: 'Upgrade',
    upgrading: 'Upgrading…',
  },

  versionItem: {
    install: 'Install',
    uninstall: 'Uninstall',
    setGlobal: 'Set as Global',
    tagLts: 'LTS',
    tagInstalled: 'Installed',
    tagGlobal: 'Global',
    downloading: 'Downloading',
    extracting: 'Extracting',
    installing: 'Installing…',
    uninstalling: 'Uninstalling…',
    statusNotInstalled: 'Not installed',
    installFailed: 'Install failed',
    more: 'More',
    apply: 'Apply',
    pause: 'Pause',
    stop: 'Stop',
    resume: 'Resume',
    retry: 'Retry',
    paused: 'Paused',
  },


  tabs: {
    versions: 'All Versions',
    projects: 'Projects',
    installed: 'Installed',
  },

  installedList: {
    empty: 'No JDKs installed yet',
  },

  projects: {
    title: 'Projects',
    empty: 'No projects yet. Click "Add Project" to get started.',
    addProject: 'Add Project',
    filterPlaceholder: 'Filter projects…',
    colName: 'Name',
    colPath: 'Path',
    colVersion: 'JDK Version',
    colActions: 'Actions',
    versionNotSet: 'Not set',
    versionMissing: 'Version uninstalled',
    remove: 'Remove',
    removeAriaLabel: 'Remove project {{name}}',
    copyPath: 'Copy path',
    loading: 'Loading…',
  },

  settings: {
    title: 'Settings',
    close: 'Close settings',
    shimStatus: 'Shim Status',
    shimInstalled: '✓ Installed',
    shimNotInstalled: '✗ Not installed',
    installShim: 'Install shim',
    reinstallShim: 'Reinstall shim',
    installing: 'Installing…',
    addToProfile: 'Add to your shell profile (Windows: run once in PowerShell, then restart the terminal):',
    installedJdks: 'Installed JDKs ({{count}})',
    noJdks: 'No JDKs installed yet.',
    remove: 'Remove',
    removeAriaLabel: 'Uninstall JDK {{version}}',
    installDir: 'Install Directory',
    installDirDefault: 'Default (~/.jdkm/store)',
    changeDir: 'Change…',
    resetDir: 'Reset to default',
    installDirWarning: 'JDKs in the old directory will no longer appear after changing.',
    closeBehavior: 'Close Behavior',
    closeBehaviorQuit: 'Quit the application',
    closeBehaviorTray: 'Minimize to system tray',
  },
}

export default en
