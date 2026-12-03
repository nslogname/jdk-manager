/**
 * VersionList — main content area showing JDK versions with a source dropdown,
 * status filter pills, and a scrollable list of VersionItem entries.
 */
import { useState, useRef, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { JdkSource, JdkVersion, InstalledJdk } from '../lib/tauri'
import { JDK_SOURCES } from '../lib/tauri'
import type { VersionProgress } from '../hooks/useVersions'
import { VersionItem } from './VersionItem'
import './VersionList.css'

type Filter = 'all' | 'installed' | 'lts'

function majorOf(version: string): string {
  return version.split('+')[0].split('.')[0]
}

/** Compare version strings (including build number), returns >0 if a is newer */
function cmpVersion(a: string, b: string): number {
  const [aBase, aBuild = '0'] = a.split('+')
  const [bBase, bBuild = '0'] = b.split('+')
  const pa = aBase.split('.').map(Number)
  const pb = bBase.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  // Base versions equal: compare build number as tiebreaker
  return Number(aBuild) - Number(bBuild)
}

interface SourceDropdownProps {
  value: JdkSource
  options: { value: JdkSource; label: string }[]
  onChange: (value: JdkSource) => void
}

function SourceDropdown({ value, options, onChange }: SourceDropdownProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = options.find(o => o.value === value)!

  useEffect(() => {
    if (!open) return
    function onMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [open])

  return (
    <div className="source-dropdown" ref={ref}>
      <button
        className={`source-dropdown__trigger${open ? ' source-dropdown__trigger--open' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current.label}
      >
        <span className="source-dropdown__label">{current.label}</span>
        <svg
          className="source-dropdown__chevron"
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <ul className="source-dropdown__menu" role="listbox">
          {options.map(opt => (
            <li
              key={opt.value}
              role="option"
              aria-selected={opt.value === value}
              className={`source-dropdown__option${opt.value === value ? ' source-dropdown__option--active' : ''}`}
              onClick={() => { onChange(opt.value); setOpen(false) }}
            >
              {opt.value === value && (
                <svg
                  className="source-dropdown__check"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {opt.value !== value && <span className="source-dropdown__check-placeholder" />}
              <span>{opt.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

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
  /** Install newVersion then uninstall oldVersion (auto-upgrade) */
  onUpgrade: (newVersion: JdkVersion, oldVersion: string) => Promise<void>
  onPause: (version: string) => void
  onStop: (version: string) => void
  onRetry: (version: JdkVersion) => void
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
  onUpgrade,
  onPause,
  onStop,
  onRetry,
}: VersionListProps) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<Filter>('all')
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [upgradingGroups, setUpgradingGroups] = useState<Set<string>>(new Set())
  // Map from "baseVersion:source" → installed JDK (highest build for that base)
  const installedByBase = new Map<string, InstalledJdk>()
  for (const j of installed) {
    const key = `${j.version.split('+')[0]}:${j.source}`
    const existing = installedByBase.get(key)
    if (!existing || cmpVersion(j.version, existing.version) > 0) {
      installedByBase.set(key, j)
    }
  }

  const filtered = versions.filter((v) => {
    if (filter === 'installed') {
      // Match by base version + source: show installed versions even if build number differs
      return installedByBase.has(`${v.version.split('+')[0]}:${v.source}`)
    }
    if (filter === 'lts') return v.isLts
    return true
  })

  // Group versions by major version.
  // Deduplicate by base version (before '+'): keep the entry with the highest build number.
  const groups = useMemo(() => {
    const byBase = new Map<string, JdkVersion>()
    for (const v of filtered) {
      const base = v.version.split('+')[0]
      const existing = byBase.get(base)
      if (!existing || cmpVersion(v.version, existing.version) > 0) {
        byBase.set(base, v)
      }
    }
    const map = new Map<string, JdkVersion[]>()
    for (const v of byBase.values()) {
      const major = majorOf(v.version)
      if (!map.has(major)) map.set(major, [])
      map.get(major)!.push(v)
    }
    return map
  }, [filtered])


  function toggleGroup(major: string) {
    setExpandedGroups(prev => {
      const next = new Set(prev)
      if (next.has(major)) next.delete(major)
      else next.add(major)
      return next
    })
  }

  async function handleUpgrade(major: string, newV: JdkVersion, oldV: string) {
    setUpgradingGroups(prev => new Set([...prev, major]))
    try {
      await onUpgrade(newV, oldV)
    } finally {
      setUpgradingGroups(prev => {
        const next = new Set(prev)
        next.delete(major)
        return next
      })
    }
  }

  const sourceLabel: Record<JdkSource, string> = {
    openjdk: t('versionList.sourceOpenjdk'),
    corretto: t('versionList.sourceCorretto'),
    zulu: t('versionList.sourceZulu'),
    liberica: t('versionList.sourceLiberica'),
    semeru: t('versionList.sourceSemeru'),
    microsoft: t('versionList.sourceMicrosoft'),
  }

  const sourceOptions = JDK_SOURCES.map(s => ({ value: s, label: sourceLabel[s] }))

  const filterLabel: Record<Filter, string> = {
    all: t('versionList.filterAll'),
    lts: t('versionList.filterLts'),
    installed: t('versionList.filterInstalled'),
  }

  return (
    <main className="version-list">
      <div className="version-list__toolbar">
        <SourceDropdown
          value={source}
          options={sourceOptions}
          onChange={onSourceChange}
        />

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
        <div className="version-list__groups">
          {[...groups.entries()].map(([major, items]) => {
            const expanded = expandedGroups.has(major)
            const isUpgrading = upgradingGroups.has(major)
            const hasLts = items.some(v => v.isLts)
            // Sort newest-first within group
            const sorted = [...items].sort((a, b) => cmpVersion(b.version, a.version))
            const latest = sorted[0]
            // Match by base version + source so build-number updates are also detected
            const installedInGroup = sorted.filter(v =>
              installedByBase.has(`${v.version.split('+')[0]}:${v.source}`)
            )
            const latestInstalled = installedInGroup.some(v => {
              const inst = installedByBase.get(`${v.version.split('+')[0]}:${v.source}`)
              // "latest installed" = installed build number >= latest available build number
              return inst !== undefined && cmpVersion(inst.version, v.version) >= 0
            })
            const hasUpdate = !latestInstalled && installedInGroup.length > 0
            // Actual installed JDK to replace during upgrade (may differ in build number)
            const outdatedInstalled = hasUpdate
              ? installedByBase.get(`${latest.version.split('+')[0]}:${latest.source}`)
              : undefined
            return (
              <div key={major} className="version-group">
                <div className={`version-group__header${expanded ? ' version-group__header--open' : ''}`}>
                  <button
                    className="version-group__toggle"
                    onClick={() => toggleGroup(major)}
                    aria-expanded={expanded}
                  >
                    <svg
                      className="version-group__chevron"
                      width="10" height="10" viewBox="0 0 24 24"
                      fill="none" stroke="currentColor" strokeWidth="2.5"
                      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <span className="version-group__title">JDK {major}</span>
                    {hasLts && <span className="version-group__lts">{t('versionItem.tagLts')}</span>}
                    {installedInGroup.length > 0 && !hasUpdate && (
                      <span className="version-group__installed-dot" />
                    )}
                  </button>
                  <div className="version-group__right">
                    {hasUpdate && (
                      <button
                        className="version-group__upgrade-btn"
                        disabled={isUpgrading}
                        onClick={() => handleUpgrade(major, latest, outdatedInstalled!.version)}
                        title={`${outdatedInstalled!.version} → ${latest.version}`}
                      >
                        {isUpgrading ? t('versionList.upgrading') : `↑ ${t('versionList.hasUpdate')}`}
                      </button>
                    )}
                    <span className="version-group__count">{items.length}</span>
                  </div>
                </div>
                {expanded && (
                  <ul className="version-group__items">
                    {sorted.map(v => {
                      // Match by base version + source to handle build-number updates correctly
                      const installedJdk = installedByBase.get(`${v.version.split('+')[0]}:${v.source}`)
                      return (
                      <VersionItem
                        key={v.version}
                        version={v}
                        installed={installedJdk}
                        progress={progress[v.version]}
                        isGlobal={installedJdk?.version === globalVersion}
                        hideSource
                        onInstall={onInstall}
                        onUninstall={onUninstall}
                        onSetGlobal={onSetGlobal}
                        onPause={onPause}
                        onStop={onStop}
                        onRetry={onRetry}
                      />
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      )}
    </main>
  )
}
