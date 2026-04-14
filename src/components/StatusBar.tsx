/**
 * StatusBar — top-level header showing the active global JDK version,
 * an optional PATH-shim warning banner, a three-way theme switcher,
 * and a language switcher (中 / EN).
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import './StatusBar.css'
import { Theme } from '../hooks/useGlobal'
import { setLang, getLang, type Lang } from '../i18n'

interface StatusBarProps {
  globalVersion: string | null
  /** Whether the shim binary files are installed in ~/.jdkm/bin/ */
  shimInstalled: boolean
  /** Whether ~/.jdkm/bin is on the system PATH */
  shimInPath: boolean
  pathExportLine: string
  theme: Theme
  onInstallShim: () => Promise<void>
  onSetTheme: (theme: Theme) => void
}

const THEME_LABEL_KEYS: Record<Theme, string> = {
  dark: 'statusBar.themeDark',
  light: 'statusBar.themeLight',
  purple: 'statusBar.themePurple',
}

export function StatusBar({
  globalVersion,
  shimInstalled,
  shimInPath,
  pathExportLine,
  theme,
  onInstallShim,
  onSetTheme,
}: StatusBarProps) {
  const { t } = useTranslation()
  const [lang, setLangState] = useState<Lang>(getLang)

  function handleSetLang(next: Lang) {
    setLang(next)
    setLangState(next)
  }

  return (
    <header className="status-bar">
      <div className="status-bar__version">
        <span className="status-bar__label">{t('statusBar.globalJdk')}</span>
        <span className="status-bar__value">{globalVersion ?? t('statusBar.notSet')}</span>
      </div>

      {!shimInstalled && (
        <div className="status-bar__warning" role="alert">
          <span>{t('statusBar.shimNotInstalled')}</span>
          <button onClick={onInstallShim} className="status-bar__btn-install">
            {t('statusBar.installShim')}
          </button>
        </div>
      )}

      {shimInstalled && !shimInPath && (
        <div className="status-bar__warning" role="alert">
          <span>{t('statusBar.addToPath')}</span>
          <code className="status-bar__code">{pathExportLine}</code>
        </div>
      )}

      <div className="status-bar__themes">
        {(['dark', 'light', 'purple'] as const).map((t_) => (
          <button
            key={t_}
            onClick={() => onSetTheme(t_)}
            className={`status-bar__theme-btn${theme === t_ ? ' status-bar__theme-btn--active' : ''}`}
            aria-label={t(THEME_LABEL_KEYS[t_])}
            aria-pressed={theme === t_}
          >
            {t(THEME_LABEL_KEYS[t_])}
          </button>
        ))}
      </div>

      <div className="status-bar__langs">
        {(['zh', 'en'] as const).map((l) => (
          <button
            key={l}
            onClick={() => handleSetLang(l)}
            className={`status-bar__theme-btn${lang === l ? ' status-bar__theme-btn--active' : ''}`}
            aria-label={l === 'zh' ? '切换到中文' : 'Switch to English'}
            aria-pressed={lang === l}
          >
            {l === 'zh' ? '中' : 'EN'}
          </button>
        ))}
      </div>
    </header>
  )
}
