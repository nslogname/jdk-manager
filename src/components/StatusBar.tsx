/**
 * StatusBar — top-level header showing the active global JDK version,
 * an optional PATH-shim warning banner, and a three-way theme switcher.
 */
import './StatusBar.css'
import { Theme } from '../hooks/useGlobal'

interface StatusBarProps {
  globalVersion: string | null
  shimInPath: boolean
  pathExportLine: string
  theme: Theme
  onInstallShim: () => void
  onSetTheme: (theme: Theme) => void
}

export function StatusBar({
  globalVersion,
  shimInPath,
  pathExportLine,
  theme,
  onInstallShim,
  onSetTheme,
}: StatusBarProps) {
  return (
    <header className="status-bar">
      <div className="status-bar__version">
        <span className="status-bar__label">Global JDK</span>
        <span className="status-bar__value">{globalVersion ?? 'Not set'}</span>
      </div>

      {!shimInPath && (
        <div className="status-bar__warning" role="alert">
          <span>Add to PATH to activate:</span>
          <code className="status-bar__code">{pathExportLine}</code>
          <button onClick={onInstallShim} className="status-bar__btn-install">
            Install shim
          </button>
        </div>
      )}

      <div className="status-bar__themes">
        {(['dark', 'light', 'purple'] as const).map((t) => (
          <button
            key={t}
            onClick={() => onSetTheme(t)}
            className={`status-bar__theme-btn${theme === t ? ' status-bar__theme-btn--active' : ''}`}
            aria-label={`${t} theme`}
            aria-pressed={theme === t}
          >
            {t}
          </button>
        ))}
      </div>
    </header>
  )
}
