/**
 * VersionList — main content area showing JDK versions with source tabs,
 * status filter pills, and a scrollable list of VersionItem entries.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { JdkSource, JdkVersion, InstalledJdk } from '../lib/tauri'
import type { VersionProgress } from '../hooks/useVersions'
import { VersionItem } from './VersionItem'
import './VersionList.css'

type Filter = 'all' | 'installed' | 'lts'

interface VersionListProps {
  source: JdkSource
  versions: JdkVersion[]
  installed: InstalledJdk[]
  globalVersion: string | null
  progress: Record<string, VersionProgress>
  loading: boolean
  refreshing: boolean
  error: string | null
  onSourceChange: (source: JdkSource) => void
  onInstall: (version: JdkVersion) => void
  onUninstall: (version: string) => void
  onSetGlobal: (version: string) => void
  onRefresh: () => void
}

export function VersionList({
  source,
  versions,
  installed,
  globalVersion,
  progress,
  loading,
  refreshing,
  error,
  onSourceChange,
  onInstall,
  onUninstall,
  onSetGlobal,
  onRefresh,
}: VersionListProps) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<Filter>('all')

  const installedSet = new Set(installed.map((j) => j.version))

  const filtered = versions.filter((v) => {
    if (filter === 'installed') return installedSet.has(v.version)
    if (filter === 'lts') return v.isLts
    return true
  })

  const sourceLabel: Record<JdkSource, string> = {
    openjdk: t('versionList.sourceOpenjdk'),
    corretto: t('versionList.sourceCorretto'),
  }

  const filterLabel: Record<Filter, string> = {
    all: t('versionList.filterAll'),
    lts: t('versionList.filterLts'),
    installed: t('versionList.filterInstalled'),
  }

  return (
    <main className="version-list">
      <div className="version-list__toolbar">
        <div className="version-list__tabs" role="tablist">
          {(['openjdk', 'corretto'] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={source === s}
              className={`version-list__tab${source === s ? ' version-list__tab--active' : ''}`}
              onClick={() => onSourceChange(s)}
            >
              {sourceLabel[s]}
            </button>
          ))}
        </div>

        <div className="version-list__filters">
          {(['all', 'lts', 'installed'] as const).map((f) => (
            <button
              key={f}
              className={`version-list__filter${filter === f ? ' version-list__filter--active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {filterLabel[f]}
            </button>
          ))}
        </div>

        <button
          className="version-list__refresh"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={t('versionList.refresh')}
        >
          {refreshing ? '↻' : '↺'}
        </button>
      </div>

      {error ? (
        <div
          className="version-list__empty"
          style={{ color: 'var(--color-danger)', padding: '16px', whiteSpace: 'pre-wrap', fontSize: '12px' }}
        >
          Error: {error}
        </div>
      ) : loading ? (
        <div className="version-list__loading">{t('versionList.loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="version-list__empty">{t('versionList.noVersions')}</div>
      ) : (
        <ul className="version-list__items">
          {filtered.map((v) => (
            <VersionItem
              key={v.version}
              version={v}
              installed={installed.find((i) => i.version === v.version)}
              progress={progress[v.version]}
              isGlobal={v.version === globalVersion}
              onInstall={onInstall}
              onUninstall={onUninstall}
              onSetGlobal={onSetGlobal}
            />
          ))}
        </ul>
      )}
    </main>
  )
}
