import { useState } from 'react'
import { useGlobal } from './hooks/useGlobal'
import { useVersions } from './hooks/useVersions'
import { useProjects } from './hooks/useProjects'
import { useConfig } from './hooks/useConfig'
import { useUpdate } from './hooks/useUpdate'
import { StatusBar } from './components/StatusBar'
import { TabBar, type MainTab } from './components/TabBar'
import { VersionList } from './components/VersionList'
import { ProjectList } from './components/ProjectList'
import { InstalledList } from './components/InstalledList'
import { Settings } from './components/Settings'
import { type JdkSource, JDK_SOURCES } from './lib/tauri'
import './App.css'

const SOURCE_KEY = 'jdkm-source'

function getStoredSource(): JdkSource {
  const s = localStorage.getItem(SOURCE_KEY)
  if (s && (JDK_SOURCES as string[]).includes(s)) return s as JdkSource
  return 'openjdk'
}

export default function App() {
  const global = useGlobal()
  const [source, setSource] = useState<JdkSource>(getStoredSource)
  const versions = useVersions(source)
  const projects = useProjects()
  const config = useConfig()
  const update = useUpdate()
  const [activeTab, setActiveTab] = useState<MainTab>('versions')
  const [showSettings, setShowSettings] = useState(false)

  function handleSourceChange(s: JdkSource) {
    setSource(s)
    localStorage.setItem(SOURCE_KEY, s)
  }

  const globalJdk = global.globalVersion
    ? global.installed.find(i => i.version === global.globalVersion)
    : undefined

  return (
    <div className="app">
      <StatusBar
        globalVersion={global.globalVersion}
        globalSource={globalJdk?.source ?? null}
        shimInstalled={global.shimInstalled}
        shimInPath={global.shimInPath}
        pathExportLine={global.pathExportLine}
        theme={global.theme}
        onInstallShim={global.installShim}
        onSetTheme={global.setTheme}
        onOpenSettings={() => setShowSettings(s => !s)}
        newVersion={update.info?.hasUpdate ? update.info.latestVersion : null}
        onOpenRelease={update.openReleasePage}
      />

      <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="app__body">
        {activeTab === 'versions' && (
          <VersionList
            source={source}
            versions={versions.versions}
            installed={global.installed}
            globalVersion={global.globalVersion}
            progress={versions.progress}
            loading={versions.loading}
            refreshing={versions.refreshing}
            error={versions.error}
            onSourceChange={handleSourceChange}
            onInstall={async (v) => {
              await versions.install(v)
              await global.refresh()
            }}
            onUninstall={async (v) => {
              await versions.uninstall(v)
              await global.refresh()
            }}
            onSetGlobal={async (v) => {
              await global.setGlobalVersion(v)
            }}
            onPause={versions.pauseInstall}
            onStop={versions.stopInstall}
            onRetry={async (v) => {
              await versions.install(v)
              await global.refresh()
            }}
            onRefresh={versions.refresh}
            onUpgrade={async (newV, oldV) => {
              await versions.install(newV)
              await versions.uninstall(oldV)
              if (global.globalVersion === oldV) {
                await global.setGlobalVersion(newV.version)
              }
              await global.refresh()
            }}
          />
        )}

        {activeTab === 'installed' && (
          <InstalledList
            installed={global.installed}
            globalVersion={global.globalVersion}
            progress={versions.progress}
            onSetGlobal={async (v) => {
              await global.setGlobalVersion(v)
            }}
            onUninstall={async (v) => {
              await versions.uninstall(v)
              await global.refresh()
            }}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectList
            projects={projects.projects}
            installed={global.installed}
            loading={projects.loading}
            error={projects.error}
            onAdd={projects.pickAndAddProject}
            onRemove={projects.removeProject}
            onSetJdk={projects.setProjectJdk}
          />
        )}

        {showSettings && (
          <Settings
            shimInstalled={global.shimInstalled}
            shimInPath={global.shimInPath}
            pathExportLine={global.pathExportLine}
            theme={global.theme}
            onInstallShim={global.installShim}
            onClose={() => setShowSettings(false)}
            installDir={config.installDir}
            onPickDir={config.pickAndSetDir}
            onResetDir={() => config.setInstallDir(null)}
            closeBehavior={config.closeBehavior}
            onSetCloseBehavior={config.setCloseBehavior}
            update={update}
          />
        )}
      </div>
    </div>
  )
}
