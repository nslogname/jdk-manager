/** English */
import type { TranslationKeys } from './zh'

const en: TranslationKeys = {
  statusBar: {
    globalJdk: 'Global JDK',
    notSet: 'Not set',
    shimNotInstalled: 'Shim not installed:',
    installShim: 'Install shim',
    addToPath: 'Add to PATH to activate:',
    themeDark: 'Dark',
    themeLight: 'Light',
    themePurple: 'Purple',
    langZh: '中',
    langEn: 'EN',
  },

  versionList: {
    sourceOpenjdk: 'OpenJDK',
    sourceCorretto: 'Corretto',
    filterAll: 'All',
    filterLts: 'LTS',
    filterInstalled: 'Installed',
    loading: 'Loading…',
    noVersions: 'No versions available',
    refresh: 'Refresh',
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
  },

  settings: {
    title: 'Settings',
    close: 'Close settings',
    shimStatus: 'Shim Status',
    shimInstalled: '✓ Installed',
    shimNotInstalled: '✗ Not installed',
    installShim: 'Install shim',
    installing: 'Installing…',
    addToProfile: 'Add to your shell profile:',
    installedJdks: 'Installed JDKs ({{count}})',
    noJdks: 'No JDKs installed yet.',
    remove: 'Remove',
    removeAriaLabel: 'Uninstall JDK {{version}}',
  },
}

export default en
