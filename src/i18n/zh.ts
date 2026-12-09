/** 翻译键结构定义 */
export interface TranslationKeys {
  common: {
    copy: string
    copied: string
  }
  statusBar: {
    globalJdk: string
    notSet: string
    shimNotInstalled: string
    installShim: string
    addToPath: string
    addToPathAuto: string
    themeDark: string
    themeLight: string
    langZh: string
    langEn: string
    newVersion: string
  }
  versionList: {
    sourceOpenjdk: string
    sourceCorretto: string
    sourceZulu: string
    sourceLiberica: string
    sourceSemeru: string
    sourceMicrosoft: string
    filterAll: string
    filterLts: string
    filterInstalled: string
    loading: string
    noVersions: string
    refresh: string
    hasUpdate: string
    upgrade: string
    upgrading: string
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
    installing: string
    uninstalling: string
    statusNotInstalled: string
    installFailed: string
    more: string
    apply: string
    pause: string
    stop: string
    resume: string
    retry: string
    paused: string
  }
  tabs: {
    versions: string
    projects: string
    installed: string
  }
  installedList: {
    empty: string
  }
  projects: {
    title: string
    empty: string
    addProject: string
    filterPlaceholder: string
    colName: string
    colPath: string
    colVersion: string
    colActions: string
    versionNotSet: string
    versionMissing: string
    remove: string
    removeAriaLabel: string
    copyPath: string
    loading: string
  }
  settings: {
    title: string
    close: string
    shimStatus: string
    shimInstalled: string
    shimNotInstalled: string
    installShim: string
    reinstallShim: string
    installing: string
    addToProfile: string
    installedJdks: string
    noJdks: string
    remove: string
    removeAriaLabel: string
    installDir: string
    installDirDefault: string
    changeDir: string
    resetDir: string
    installDirWarning: string
    closeBehavior: string
    closeBehaviorQuit: string
    closeBehaviorTray: string
    about: string
    currentVersion: string
    checkUpdate: string
    checkingUpdate: string
    upToDate: string
    updateAvailable: string
    download: string
    checkFailed: string
  }
}

/** 简体中文 */
const zh: TranslationKeys = {
  common: {
    copy: '复制',
    copied: '已复制',
  },

  // StatusBar
  statusBar: {
    globalJdk: '全局 JDK',
    notSet: '未设置全局 JDK',
    shimNotInstalled: 'Shim 未安装：',
    installShim: '安装 Shim',
    addToPath: '添加到 PATH 以激活：',
    addToPathAuto: '自动添加',
    themeDark: '深色',
    themeLight: '浅色',
    langZh: '中文',
    langEn: 'English',
    newVersion: '新版本 v{{version}}',
  },

  // VersionList
  versionList: {
    sourceOpenjdk: 'OpenJDK (Temurin)',
    sourceCorretto: 'Amazon Corretto',
    sourceZulu: 'Azul Zulu',
    sourceLiberica: 'Liberica',
    sourceSemeru: 'IBM Semeru',
    sourceMicrosoft: 'Microsoft OpenJDK',
    filterAll: '全部',
    filterLts: 'LTS',
    filterInstalled: '已安装',
    loading: '加载中…',
    noVersions: '暂无可用版本',
    refresh: '刷新',
    hasUpdate: '有新版本',
    upgrade: '升级',
    upgrading: '升级中…',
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
    installing: '安装中…',
    uninstalling: '卸载中…',
    statusNotInstalled: '未安装',
    installFailed: '安装失败',
    more: '更多',
    apply: '应用',
    pause: '暂停',
    stop: '停止',
    resume: '继续',
    retry: '重试',
    paused: '已暂停',
  },


  tabs: {
    versions: '所有版本',
    projects: '项目',
    installed: '已安装版本',
  },

  installedList: {
    empty: '尚未安装任何 JDK',
  },

  projects: {
    title: '项目',
    empty: '暂无项目，点击「添加项目」开始',
    addProject: '添加项目',
    filterPlaceholder: '过滤项目…',
    colName: '项目名称',
    colPath: '项目路径',
    colVersion: '版本',
    colActions: '操作',
    versionNotSet: '未设置',
    versionMissing: '版本已卸载',
    remove: '移除',
    removeAriaLabel: '移除项目 {{name}}',
    copyPath: '复制路径',
    loading: '加载中…',
  },

  // Settings
  settings: {
    title: '设置',
    close: '关闭设置',
    shimStatus: 'Shim 状态',
    shimInstalled: '✓ 已安装',
    shimNotInstalled: '✗ 未安装',
    installShim: '安装 Shim',
    reinstallShim: '重新安装 Shim',
    installing: '安装中…',
    addToProfile: '添加到 Shell 配置文件（Windows：在 PowerShell 中执行一次，并重启终端）：',
    installedJdks: '已安装的 JDK（{{count}}）',
    noJdks: '暂未安装任何 JDK。',
    remove: '移除',
    removeAriaLabel: '移除 JDK {{version}}',
    installDir: '安装目录',
    installDirDefault: '默认（~/.jdkm/store）',
    changeDir: '更改…',
    resetDir: '恢复默认',
    installDirWarning: '更改安装目录后，原目录中的 JDK 将不再显示',
    closeBehavior: '关闭行为',
    closeBehaviorQuit: '直接退出程序',
    closeBehaviorTray: '最小化到系统托盘',
    about: '关于',
    currentVersion: '当前版本 v{{version}}',
    checkUpdate: '检查更新',
    checkingUpdate: '检查中…',
    upToDate: '已是最新版本',
    updateAvailable: '发现新版本 v{{version}}',
    download: '前往下载',
    checkFailed: '检查更新失败：{{error}}',
  },
} as const

export default zh
