/**
 * Settings panel — displays installed JDK list, shim status, and PATH setup guide.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import './Settings.css'
import type { InstalledJdk } from '../lib/tauri'
import type { Theme } from '../hooks/useGlobal'

interface SettingsProps {
  /** List of currently installed JDKs */
  installed: InstalledJdk[]
  /** Whether the jdkm shim binary is installed */
  shimInstalled: boolean
  /** Whether the shim directory is on the system PATH */
  shimInPath: boolean
  /** Shell export line the user needs to add to their profile */
  pathExportLine: string
  /** Current UI theme */
  theme: Theme
  /** Callback to trigger shim installation */
  onInstallShim: () => Promise<void>
  /** Callback to uninstall a JDK by version string */
  onUninstall: (version: string) => void
  /** Callback to close the settings panel */
  onClose: () => void
}

export function Settings({
  installed,
  shimInstalled,
  shimInPath,
  pathExportLine,
  theme: _theme,
  onInstallShim,
  onUninstall,
  onClose,
}: SettingsProps) {
  const { t } = useTranslation()
  const [shimError, setShimError] = useState<string | null>(null)
  const [shimLoading, setShimLoading] = useState(false)

  async function handleInstallShim() {
    setShimError(null)
    setShimLoading(true)
    try {
      await onInstallShim()
    } catch (e) {
      setShimError(e instanceof Error ? e.message : String(e))
    } finally {
      setShimLoading(false)
    }
  }

  return (
    <aside className="settings" aria-label={t('settings.title')}>
      <div className="settings__header">
        <h2 className="settings__title">{t('settings.title')}</h2>
        <button className="settings__close" onClick={onClose} aria-label={t('settings.close')}>
          ✕
        </button>
      </div>

      <section className="settings__section" aria-labelledby="shim-heading">
        <h3 id="shim-heading" className="settings__section-title">
          {t('settings.shimStatus')}
        </h3>
        <div className="settings__shim-status">
          <span
            className={`settings__indicator${shimInstalled ? ' settings__indicator--ok' : ' settings__indicator--warn'}`}
          >
            {shimInstalled ? t('settings.shimInstalled') : t('settings.shimNotInstalled')}
          </span>
          {!shimInstalled && (
            <button
              className="settings__btn-install"
              onClick={handleInstallShim}
              disabled={shimLoading}
            >
              {shimLoading ? t('settings.installing') : t('settings.installShim')}
            </button>
          )}
          {shimError && <p className="settings__error">{shimError}</p>}
        </div>
        {!shimInPath && shimInstalled && (
          <div className="settings__path-guide">
            <p className="settings__path-desc">{t('settings.addToProfile')}</p>
            <code className="settings__code">{pathExportLine}</code>
          </div>
        )}
      </section>

      <section className="settings__section" aria-labelledby="installed-heading">
        <h3 id="installed-heading" className="settings__section-title">
          {t('settings.installedJdks', { count: installed.length })}
        </h3>
        {installed.length === 0 ? (
          <p className="settings__empty">{t('settings.noJdks')}</p>
        ) : (
          <ul className="settings__installed-list">
            {installed.map((jdk) => (
              <li key={jdk.version} className="settings__installed-item">
                <div className="settings__installed-info">
                  <span className="settings__installed-version">{jdk.version}</span>
                  <span className="settings__installed-source">{jdk.source}</span>
                </div>
                <button
                  className="settings__btn-uninstall"
                  onClick={() => onUninstall(jdk.version)}
                  aria-label={t('settings.removeAriaLabel', { version: jdk.version })}
                >
                  {t('settings.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  )
}
