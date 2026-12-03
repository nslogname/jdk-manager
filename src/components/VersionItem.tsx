/**
 * VersionItem — single row displaying one JDK version.
 * Shows status badge (未安装 / 已安装 / 当前) and context-aware action buttons.
 * Installed versions use a "更多" dropdown containing apply and uninstall actions.
 */
import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import './VersionItem.css'
import type { JdkVersion, InstalledJdk, JdkSource } from '../lib/tauri'
import type { VersionProgress } from '../hooks/useVersions'

const SOURCE_I18N_KEY: Record<JdkSource, string> = {
  openjdk: 'versionList.sourceOpenjdk',
  corretto: 'versionList.sourceCorretto',
  zulu: 'versionList.sourceZulu',
  liberica: 'versionList.sourceLiberica',
  semeru: 'versionList.sourceSemeru',
  microsoft: 'versionList.sourceMicrosoft',
}

interface VersionItemProps {
  version: JdkVersion
  /** undefined when the version is not installed */
  installed: InstalledJdk | undefined
  /** undefined when no active operation for this version */
  progress: VersionProgress | undefined
  /** true when this is the active global JDK */
  isGlobal: boolean
  /** hide the source label when already shown in a group header */
  hideSource?: boolean
  onInstall: (version: JdkVersion) => void
  onUninstall: (version: string) => void
  onSetGlobal: (version: string) => void
  onPause: (version: string) => void
  onStop: (version: string) => void
  onRetry: (version: JdkVersion) => void
}

export function VersionItem({ version, installed, progress, isGlobal, hideSource, onInstall, onUninstall, onSetGlobal, onPause, onStop, onRetry }: VersionItemProps) {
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

  const isDownloading = progress?.status === 'downloading'
  const isExtracting = progress?.status === 'extracting'
  const isUninstalling = progress?.status === 'uninstalling'
  const isPaused = progress?.status === 'paused'
  const isError = progress?.status === 'error'
  const pct = (isDownloading || isPaused) && (progress?.total ?? 0) > 0
    ? Math.round((progress!.downloaded / progress!.total) * 100)
    : 0
  // Only show the determinate bar once progress is visible (>=1%)
  // to avoid a stuck-looking empty bar at 0% on large files
  const hasVisibleProgress = (isDownloading || isPaused) && pct >= 1
  const isActive = isDownloading || isExtracting || isUninstalling || isPaused || isError

  return (
    <li className={`version-item${isGlobal ? ' version-item--global' : ''}`}>
      <div className="version-item__info">
        <span className="version-item__version">{version.version.split('+')[0]}</span>
        {version.isLts && <span className="version-item__lts">{t('versionItem.tagLts')}</span>}
        {!hideSource && <span className="version-item__source">{t(SOURCE_I18N_KEY[version.source])}</span>}
      </div>

      <div className="version-item__status">
        {isActive ? (
          <div className="version-item__dl-status">
            {hasVisibleProgress ? (
              <>
                <div className="version-item__progress-track version-item__progress-track--sm">
                  <div
                    className="version-item__progress-bar"
                    style={{ width: `${pct}%` }}
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
                <span className="version-item__dl-pct">{pct}%</span>
              </>
            ) : isDownloading ? (
              <div className="version-item__progress-track version-item__progress-track--sm">
                <div className="version-item__progress-bar version-item__progress-bar--indeterminate" />
              </div>
            ) : isExtracting ? (
              <span className="version-item__badge version-item__badge--none">{t('versionItem.extracting')}</span>
            ) : isUninstalling ? (
              <span className="version-item__badge version-item__badge--none">{t('versionItem.uninstalling')}</span>
            ) : isPaused ? (
              <span className="version-item__badge version-item__badge--paused">{t('versionItem.paused')}</span>
            ) : isError ? (
              <span className="version-item__badge version-item__badge--error">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {t('versionItem.installFailed')}
              </span>
            ) : null}
          </div>
        ) : isGlobal ? (
          <span className="version-item__badge version-item__badge--current">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {t('versionItem.tagGlobal')}
          </span>
        ) : installed ? (
          <span className="version-item__badge version-item__badge--installed">
            {t('versionItem.tagInstalled')}
          </span>
        ) : (
          <span className="version-item__badge version-item__badge--none">
            {t('versionItem.statusNotInstalled')}
          </span>
        )}
      </div>

      <div className="version-item__actions">
        {isActive ? (
          <div className="version-item__ctrl-btns">
            {isDownloading && (
              <button
                className="version-item__ctrl-btn"
                aria-label={t('versionItem.pause')}
                title={t('versionItem.pause')}
                onClick={() => onPause(version.version)}
              >
                {/* Pause icon */}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />
                </svg>
              </button>
            )}
            {isPaused && (
              <button
                className="version-item__ctrl-btn"
                aria-label={t('versionItem.resume')}
                title={t('versionItem.resume')}
                onClick={() => onRetry(version)}
              >
                {/* Play icon */}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </button>
            )}
            {isError && (
              <button
                className="version-item__ctrl-btn"
                aria-label={t('versionItem.retry')}
                title={t('versionItem.retry')}
                onClick={() => onRetry(version)}
              >
                {/* Retry icon */}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="1 4 1 10 7 10" />
                  <path d="M3.51 15a9 9 0 1 0 .49-3.58" />
                </svg>
              </button>
            )}
            {(isDownloading || isExtracting || isUninstalling || isPaused) && (
              <button
                className="version-item__ctrl-btn version-item__ctrl-btn--danger"
                aria-label={t('versionItem.stop')}
                title={t('versionItem.stop')}
                onClick={() => onStop(version.version)}
              >
                {/* Stop icon */}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                </svg>
              </button>
            )}
          </div>
        ) : installed ? (
          <div className="version-item__more" ref={moreRef}>
            <button
              className={`version-item__more-btn${moreOpen ? ' version-item__more-btn--open' : ''}`}
              onClick={() => setMoreOpen(o => !o)}
              aria-haspopup="true"
              aria-expanded={moreOpen}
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
                    onClick={() => { onSetGlobal(installed!.version); setMoreOpen(false) }}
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
                    onClick={() => { onUninstall(installed!.version); setMoreOpen(false) }}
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
        ) : (
          <button
            className="version-item__btn version-item__btn--install"
            onClick={() => onInstall(version)}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {t('versionItem.install')}
          </button>
        )}
      </div>
    </li>
  )
}
