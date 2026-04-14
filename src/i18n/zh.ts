/** 翻译键结构定义 */
export interface TranslationKeys {
  statusBar: {
    globalJdk: string
    notSet: string
    shimNotInstalled: string
    installShim: string
    addToPath: string
    themeDark: string
    themeLight: string
    themePurple: string
    langZh: string
    langEn: string
  }
  versionList: {
    sourceOpenjdk: string
    sourceCorretto: string
    filterAll: string
    filterLts: string
    filterInstalled: string
    loading: string
    noVersions: string
    refresh: string
  }
  versionItem: {
    install: string
    uninstall: string
    setGlobal: string
    tagLts: string
    tagInstalled: string
    tagGlobal: string
    downloading: string
    extracting: string
  }
  settings: {
    title: string
    close: string
    shimStatus: string
    shimInstalled: string
    shimNotInstalled: string
    installShim: string
    installing: string
    addToProfile: string
    installedJdks: string
    noJdks: string
    remove: string
    removeAriaLabel: string
  }
}

/** 简体中文 */
const zh: TranslationKeys = {
  // StatusBar
  statusBar: {
    globalJdk: '全局 JDK',
    notSet: '未设置',
    shimNotInstalled: 'Shim 未安装：',
    installShim: '安装 Shim',
    addToPath: '添加到 PATH 以激活：',
    themeDark: '深色',
    themeLight: '浅色',
    themePurple: '紫色',
    langZh: '中',
    langEn: 'EN',
  },

  // VersionList
  versionList: {
    sourceOpenjdk: 'OpenJDK',
    sourceCorretto: 'Corretto',
    filterAll: '全部',
    filterLts: 'LTS',
    filterInstalled: '已安装',
    loading: '加载中…',
    noVersions: '暂无可用版本',
    refresh: '刷新',
  },

  // VersionItem
  versionItem: {
    install: '安装',
    uninstall: '卸载',
    setGlobal: '设为全局',
    tagLts: 'LTS',
    tagInstalled: '已安装',
    tagGlobal: '全局',
    downloading: '下载中',
    extracting: '解压中',
  },

  // Settings
  settings: {
    title: '设置',
    close: '关闭设置',
    shimStatus: 'Shim 状态',
    shimInstalled: '✓ 已安装',
    shimNotInstalled: '✗ 未安装',
    installShim: '安装 Shim',
    installing: '安装中…',
    addToProfile: '添加到 Shell 配置文件：',
    installedJdks: '已安装的 JDK（{{count}}）',
    noJdks: '暂未安装任何 JDK。',
    remove: '移除',
    removeAriaLabel: '移除 JDK {{version}}',
  },
} as const

export default zh
