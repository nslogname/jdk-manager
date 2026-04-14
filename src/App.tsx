import { useState } from 'react'
import { useGlobal } from './hooks/useGlobal'
import { useVersions } from './hooks/useVersions'
import { StatusBar } from './components/StatusBar'
import { VersionList } from './components/VersionList'
import { Settings } from './components/Settings'
import type { JdkSource } from './lib/tauri'
import './App.css'

export default function App() {
  const global = useGlobal()
  const [source, setSource] = useState<JdkSource>('openjdk')
  const versions = useVersions(source)
  const [showSettings, setShowSettings] = useState(false)

  return (
    <div className="app">
      <StatusBar
        globalVersion={global.globalVersion}
        shimInstalled={global.shimInstalled}
        shimInPath={global.shimInPath}
        pathExportLine={global.pathExportLine}
        theme={global.theme}
        onInstallShim={global.installShim}
        onSetTheme={global.setTheme}
      />

      <div className="app__body">
        <VersionList
          source={source}
          versions={versions.versions}
          installed={global.installed}
          globalVersion={global.globalVersion}
          progress={versions.progress}
          loading={versions.loading}
          refreshing={versions.refreshing}
          error={versions.error}
          onSourceChange={setSource}
          onInstall={versions.install}
          onUninstall={async (v) => {
            await versions.uninstall(v)
            await global.refresh()
          }}
          onSetGlobal={async (v) => {
            await global.setGlobalVersion(v)
          }}
          onRefresh={versions.refresh}
        />

        {showSettings && (
          <Settings
            installed={global.installed}
            shimInstalled={global.shimInstalled}
            shimInPath={global.shimInPath}
            pathExportLine={global.pathExportLine}
            theme={global.theme}
            onInstallShim={global.installShim}
            onUninstall={async (v) => {
              await versions.uninstall(v)
              await global.refresh()
            }}
            onClose={() => setShowSettings(false)}
          />
        )}
      </div>

      {/* Settings toggle button — bottom-right floating */}
      <button
        className="app__settings-toggle"
        onClick={() => setShowSettings((s) => !s)}
        aria-label="Toggle settings"
        aria-expanded={showSettings}
      >
        ⚙
      </button>
    </div>
  )
}
