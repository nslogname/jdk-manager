/**
 * StatusBar — top-level header showing the active global JDK version,
 * an optional PATH-shim warning banner, a theme icon-dropdown,
 * and a language icon-dropdown.
 */
import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import './StatusBar.css'
import { Theme } from '../hooks/useGlobal'
import { setLang, getLang, type Lang } from '../i18n'
import type { JdkSource } from '../lib/tauri'
import { CopyButton } from './CopyButton'

const SOURCE_I18N_KEY: Record<JdkSource, string> = {
  openjdk: 'versionList.sourceOpenjdk',
  corretto: 'versionList.sourceCorretto',
  zulu: 'versionList.sourceZulu',
  liberica: 'versionList.sourceLiberica',
  semeru: 'versionList.sourceSemeru',
  microsoft: 'versionList.sourceMicrosoft',
}

interface StatusBarProps {
  globalVersion: string | null
  globalSource: JdkSource | null
  /** Whether the shim binary files are installed in ~/.jdkm/bin/ */
  shimInstalled: boolean
  /** Whether ~/.jdkm/bin is on the system PATH */
  shimInPath: boolean
  pathExportLine: string
  theme: Theme
  onInstallShim: () => Promise<void>
  onSetTheme: (theme: Theme) => void
  onOpenSettings: () => void
  /** Latest release version when newer than the running app, else null */
  newVersion: string | null
  /** Open the latest release page in the browser */
  onOpenRelease: () => void
}

interface SelectOption {
  value: string
  icon: React.ReactNode
  label: string
}

interface IconSelectProps {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  /** Accessible label for the listbox (describes the selection category) */
  listboxAriaLabel: string
}

function IconSelect({
  value,
  options,
  onChange,
  listboxAriaLabel,
}: IconSelectProps) {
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
    <div className="icon-select" ref={ref}>
      <button
        className={`icon-select__trigger${open ? ' icon-select__trigger--open' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-label={current.label}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {current.icon}
        <svg
          className="icon-select__chevron"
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
        <ul className="icon-select__menu" role="listbox" aria-label={listboxAriaLabel}>
          {options.map(opt => (
            <li
              key={opt.value}
              role="option"
              aria-selected={opt.value === value}
              className={`icon-select__option${opt.value === value ? ' icon-select__option--active' : ''}`}
              onClick={() => {
                onChange(opt.value)
                setOpen(false)
              }}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const MoonIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
)

const SunIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
)



export function StatusBar({
  globalVersion,
  globalSource,
  shimInstalled,
  shimInPath,
  pathExportLine,
  theme,
  onInstallShim,
  onSetTheme,
  onOpenSettings,
  newVersion,
  onOpenRelease,
}: StatusBarProps) {
  const { t } = useTranslation()
  const [lang, setLangState] = useState<Lang>(getLang)

  function handleSetLang(next: Lang) {
    setLang(next)
    setLangState(next)
  }

  const themeOptions: SelectOption[] = [
    { value: 'dark', icon: <MoonIcon />, label: t('statusBar.themeDark') },
    { value: 'light', icon: <SunIcon />, label: t('statusBar.themeLight') },
  ]

  const langOptions: SelectOption[] = [
    { value: 'zh', icon: <span className="icon-select__lang-text">中</span>, label: t('statusBar.langZh') },
    { value: 'en', icon: <span className="icon-select__lang-text">EN</span>, label: t('statusBar.langEn') },
  ]

  return (
    <header className="status-bar" data-tauri-drag-region>
      {!shimInstalled && (
        <div className="status-bar__warning" role="alert" data-tauri-drag-region>
          <span data-tauri-drag-region>{t('statusBar.shimNotInstalled')}</span>
          <button onClick={onInstallShim} className="status-bar__btn-install">
            {t('statusBar.installShim')}
          </button>
        </div>
      )}

      {shimInstalled && !shimInPath && (
        <div className="status-bar__warning" role="alert" data-tauri-drag-region>
          <span data-tauri-drag-region>{t('statusBar.addToPath')}</span>
          <code className="status-bar__code">{pathExportLine}</code>
          <CopyButton text={pathExportLine} />
          <button onClick={onInstallShim} className="status-bar__btn-install">
            {t('statusBar.addToPathAuto')}
          </button>
        </div>
      )}

      <div className="status-bar__controls" data-tauri-drag-region>
        {newVersion && (
          <button className="status-bar__update" onClick={onOpenRelease}>
            {t('statusBar.newVersion', { version: newVersion })}
          </button>
        )}
        <div className="status-bar__indicator" data-tauri-drag-region>
          <span className={`status-bar__dot status-bar__dot--${globalVersion ? 'set' : 'unset'}`} aria-hidden="true" />
          {globalVersion ? (
            <>
              <span className="status-bar__value">{globalVersion.split('+')[0]}</span>
              {globalSource && <span className="status-bar__source">{t(SOURCE_I18N_KEY[globalSource])}</span>}
            </>
          ) : (
            <span className="status-bar__value-unset">{t('statusBar.notSet')}</span>
          )}
        </div>
        <span className="status-bar__sep" aria-hidden="true" />
        <IconSelect
          value={theme}
          options={themeOptions}
          onChange={v => onSetTheme(v as Theme)}
          listboxAriaLabel={t('statusBar.themeDark')}
        />
        <IconSelect
          value={lang}
          options={langOptions}
          onChange={v => handleSetLang(v as Lang)}
          listboxAriaLabel={t('statusBar.langZh')}
        />
        <button
          className="status-bar__icon-btn"
          onClick={onOpenSettings}
          aria-label={t('settings.title')}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  )
}
