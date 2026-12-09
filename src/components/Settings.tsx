/**
 * Settings panel — displays installed JDK list, shim status, and PATH setup guide.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import './Settings.css'
import type { Theme } from '../hooks/useGlobal'
import type { CloseBehavior } from '../hooks/useConfig'
import { CopyButton } from './CopyButton'
import type { UpdateState } from '../hooks/useUpdate'

interface SettingsProps {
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
  /** Callback to close the settings panel */
  onClose: () => void
  /** Custom JDK install directory (null = default) */
  installDir: string | null
  /** Open directory picker and update install dir */
  onPickDir: () => Promise<void>
  /** Reset install dir to default */
  onResetDir: () => Promise<void>
  /** Current close behavior: 'quit' or 'tray' */
  closeBehavior: CloseBehavior
  /** Callback to update close behavior */
  onSetCloseBehavior: (behavior: CloseBehavior) => Promise<void>
  /** App version and update-check state */
  update: UpdateState
}

export function Settings({
  shimInstalled,
  shimInPath,
  pathExportLine,
  theme: _theme,
  onInstallShim,
  onClose,
  installDir,
  onPickDir,
  onResetDir,
  closeBehavior,
  onSetCloseBehavior,
  update,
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
          {shimInstalled ? (
            <button
              className={`settings__shim-reload${shimLoading ? ' settings__shim-reload--spinning' : ''}`}
              onClick={handleInstallShim}
              disabled={shimLoading}
              aria-label={t('settings.reinstallShim')}
              title={t('settings.reinstallShim')}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 .49-4.95" />
              </svg>
            </button>
          ) : (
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
            <div className="settings__code-row">
              <code className="settings__code">{pathExportLine}</code>
              <CopyButton text={pathExportLine} />
            </div>
          </div>
        )}
      </section>

        <section className="settings__section">
          <h3 className="settings__section-title">{t('settings.installDir')}</h3>
          <div className="settings__dir-row">
            <input
              className="settings__dir-input"
              type="text"
              readOnly
              value={installDir ?? t('settings.installDirDefault')}
              title={installDir ?? ''}
            />
            {installDir && (
              <button
                className="settings__dir-icon-btn"
                onClick={onResetDir}
                aria-label={t('settings.resetDir')}
                title={t('settings.resetDir')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
            <button
              className="settings__dir-icon-btn settings__dir-icon-btn--edit"
              onClick={onPickDir}
              aria-label={t('settings.changeDir')}
              title={t('settings.changeDir')}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
          </div>
          {installDir && (
            <p className="settings__warn-note">{t('settings.installDirWarning')}</p>
          )}
        </section>

        <section className="settings__section">
          <h3 className="settings__section-title">{t('settings.closeBehavior')}</h3>
          <div className="settings__radio-group">
            <label className="settings__radio-option">
              <input
                type="radio"
                name="close-behavior"
                value="quit"
                checked={closeBehavior === 'quit'}
                onChange={() => onSetCloseBehavior('quit')}
              />
              <span>{t('settings.closeBehaviorQuit')}</span>
            </label>
            <label className="settings__radio-option">
              <input
                type="radio"
                name="close-behavior"
                value="tray"
                checked={closeBehavior === 'tray'}
                onChange={() => onSetCloseBehavior('tray')}
              />
              <span>{t('settings.closeBehaviorTray')}</span>
            </label>
          </div>
        </section>

        <section className="settings__section">
          <h3 className="settings__section-title">{t('settings.about')}</h3>
          <div className="settings__update-row">
            {update.currentVersion && (
              <span className="settings__version">
                {t('settings.currentVersion', { version: update.currentVersion })}
              </span>
            )}
            <button className="settings__btn-secondary" onClick={update.check} disabled={update.checking}>
              {update.checking ? t('settings.checkingUpdate') : t('settings.checkUpdate')}
            </button>
          </div>
          {update.error ? (
            <p className="settings__error">{t('settings.checkFailed', { error: update.error })}</p>
          ) : update.info?.hasUpdate ? (
            <div className="settings__update-row">
              <span className="settings__update-available">
                {t('settings.updateAvailable', { version: update.info.latestVersion })}
              </span>
              <button className="settings__btn-install" onClick={update.openReleasePage}>
                {t('settings.download')}
              </button>
            </div>
          ) : update.info && (
            <p className="settings__update-note">{t('settings.upToDate')}</p>
          )}
        </section>

    </aside>
  )
}
