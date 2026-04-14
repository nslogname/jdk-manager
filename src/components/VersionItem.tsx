/**
 * VersionItem — single row displaying one JDK version with install/uninstall/set-global actions.
 * Shows a progress bar while a download is active.
 */
import { useTranslation } from 'react-i18next'
import './VersionItem.css'
import type { JdkVersion, InstalledJdk } from '../lib/tauri'
import type { VersionProgress } from '../hooks/useVersions'

interface VersionItemProps {
  version: JdkVersion
  /** undefined when the version is not installed */
  installed: InstalledJdk | undefined
  /** undefined when no active operation for this version */
  progress: VersionProgress | undefined
  /** true when this is the active global JDK */
  isGlobal: boolean
  onInstall: (version: JdkVersion) => void
  onUninstall: (version: string) => void
  onSetGlobal: (version: string) => void
}

export function VersionItem({ version, installed, progress, isGlobal, onInstall, onUninstall, onSetGlobal }: VersionItemProps) {
  const { t } = useTranslation()

  const isDownloading = progress?.status === 'downloading'
  const pct = isDownloading && progress.total > 0
    ? Math.round((progress.downloaded / progress.total) * 100)
    : 0

  return (
    <li className={`version-item${isGlobal ? ' version-item--global' : ''}`}>
      <div className="version-item__info">
        <span className="version-item__version">{version.version}</span>
        {version.isLts && <span className="version-item__lts">{t('versionItem.tagLts')}</span>}
        <span className="version-item__source">{version.source.toUpperCase()}</span>
      </div>

      <div className="version-item__actions">
        {isDownloading ? (
          <div className="version-item__progress">
            <div
              className="version-item__progress-bar"
              style={{ width: `${pct}%` }}
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            />
            <span className="version-item__progress-label">{pct}%</span>
          </div>
        ) : installed ? (
          <>
            <button
              className="version-item__btn version-item__btn--primary"
              onClick={() => onSetGlobal(version.version)}
              disabled={isGlobal}
            >
              {isGlobal ? t('versionItem.tagGlobal') : t('versionItem.setGlobal')}
            </button>
            <button
              className="version-item__btn version-item__btn--danger"
              onClick={() => onUninstall(version.version)}
            >
              {t('versionItem.uninstall')}
            </button>
          </>
        ) : (
          <button
            className="version-item__btn version-item__btn--install"
            onClick={() => onInstall(version)}
          >
            {t('versionItem.install')}
          </button>
        )}
      </div>
    </li>
  )
}
