/**
 * InstalledList — lists all installed JDK versions sorted by version descending.
 * Each row shows the version + source and a "更多" dropdown with apply / uninstall.
 */
import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { InstalledJdk, JdkSource } from '../lib/tauri'
import type { VersionProgress } from '../hooks/useVersions'
import './InstalledList.css'

const SOURCE_I18N_KEY: Record<JdkSource, string> = {
  openjdk: 'versionList.sourceOpenjdk',
  corretto: 'versionList.sourceCorretto',
  zulu: 'versionList.sourceZulu',
  liberica: 'versionList.sourceLiberica',
  semeru: 'versionList.sourceSemeru',
  microsoft: 'versionList.sourceMicrosoft',
}

function parseVersion(v: string): number[] {
  return v.split('+')[0].split('.').map(n => parseInt(n, 10) || 0)
}

function compareVersionsDesc(a: InstalledJdk, b: InstalledJdk): number {
  const av = parseVersion(a.version)
  const bv = parseVersion(b.version)
  for (let i = 0; i < Math.max(av.length, bv.length); i++) {
    const diff = (bv[i] ?? 0) - (av[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

interface InstalledRowProps {
  jdk: InstalledJdk
  isGlobal: boolean
  progress: VersionProgress | undefined
  onSetGlobal: (version: string) => void
  onUninstall: (version: string) => void
}

function InstalledRow({ jdk, isGlobal, progress, onSetGlobal, onUninstall }: InstalledRowProps) {
  const { t } = useTranslation()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!moreOpen) return
    function onMouseDown(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [moreOpen])

  const isUninstalling = progress?.status === 'uninstalling'
  const displayVersion = jdk.version.split('+')[0]
  const sourceName = t(SOURCE_I18N_KEY[jdk.source])

  return (
    <li className={`installed-row${isGlobal ? ' installed-row--global' : ''}`}>
      <div className="installed-row__info">
        <span className="installed-row__version">{displayVersion}</span>
        <span className="installed-row__source">({sourceName})</span>
      </div>

      <div className="installed-row__status">
        {isUninstalling ? (
          <span className="installed-row__badge installed-row__badge--muted">
            {t('versionItem.uninstalling')}
          </span>
        ) : isGlobal ? (
          <span className="installed-row__badge installed-row__badge--current">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {t('versionItem.tagGlobal')}
          </span>
        ) : null}
      </div>

      <div className="installed-row__actions">
        <div className="version-item__more" ref={moreRef}>
          <button
            className={`version-item__more-btn${moreOpen ? ' version-item__more-btn--open' : ''}`}
            onClick={() => setMoreOpen(o => !o)}
            aria-haspopup="true"
            aria-expanded={moreOpen}
            disabled={isUninstalling}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
            {t('versionItem.more')}
          </button>
          {moreOpen && (
            <ul className="version-item__more-menu" role="menu">
              <li role="menuitem">
                <button
                  className="version-item__more-item"
                  onClick={() => { onSetGlobal(jdk.version); setMoreOpen(false) }}
                  disabled={isGlobal}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
                    <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
                  </svg>
                  {t('versionItem.apply')}
                </button>
              </li>
              <li role="menuitem">
                <button
                  className="version-item__more-item version-item__more-item--danger"
                  onClick={() => { onUninstall(jdk.version); setMoreOpen(false) }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                  </svg>
                  {t('versionItem.uninstall')}
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>
    </li>
  )
}

interface InstalledListProps {
  installed: InstalledJdk[]
  globalVersion: string | null
  progress: Record<string, VersionProgress>
  onSetGlobal: (version: string) => void
  onUninstall: (version: string) => void
}

export function InstalledList({ installed, globalVersion, progress, onSetGlobal, onUninstall }: InstalledListProps) {
  const { t } = useTranslation()

  const sorted = [...installed].sort(compareVersionsDesc)

  if (sorted.length === 0) {
    return (
      <div className="installed-list__empty">
        {t('installedList.empty')}
      </div>
    )
  }

  return (
    <div className="installed-list">
      <ul className="installed-list__items">
        {sorted.map(jdk => (
          <InstalledRow
            key={jdk.version}
            jdk={jdk}
            isGlobal={globalVersion === jdk.version}
            progress={progress[jdk.version]}
            onSetGlobal={onSetGlobal}
            onUninstall={onUninstall}
          />
        ))}
      </ul>
    </div>
  )
}
