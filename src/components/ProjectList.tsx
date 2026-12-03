/**
 * ProjectList — shows registered projects with their assigned JDK versions.
 * Allows adding projects via directory picker, changing versions, and removing entries.
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ProjectEntry, InstalledJdk, JdkSource } from '../lib/tauri'
import './ProjectList.css'

const SOURCE_LABEL: Record<JdkSource, string> = {
  openjdk: 'OpenJDK (Temurin)',
  corretto: 'Amazon Corretto',
  zulu: 'Azul Zulu',
  liberica: 'Liberica',
  semeru: 'IBM Semeru',
  microsoft: 'Microsoft OpenJDK',
}

function parseVer(v: string): number[] {
  return v.split('+')[0].split('.').map(n => parseInt(n, 10) || 0)
}

function sortDesc(a: InstalledJdk, b: InstalledJdk): number {
  const av = parseVer(a.version)
  const bv = parseVer(b.version)
  for (let i = 0; i < Math.max(av.length, bv.length); i++) {
    const d = (bv[i] ?? 0) - (av[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

interface ProjectListProps {
  projects: ProjectEntry[]
  installed: InstalledJdk[]
  loading: boolean
  error: string | null
  onAdd: () => Promise<void>
  onRemove: (path: string) => Promise<void>
  onSetJdk: (path: string, version: string | null, source: string | null) => Promise<void>
}

function projectName(path: string): string {
  return path.split('/').filter(Boolean).pop() ?? path
}

/** Strip build number: "8.0.472+8" → "8.0.472" */
function formatVersion(v: string): string {
  return v.split('+')[0]
}

interface DropdownState {
  path: string
  rect: DOMRect
}

export function ProjectList({ projects, installed, loading, error, onAdd, onRemove, onSetJdk }: ProjectListProps) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [dropdown, setDropdown] = useState<DropdownState | null>(null)

  const filtered = projects.filter(p => {
    const q = filter.toLowerCase()
    return !q || projectName(p.path).toLowerCase().includes(q) || p.path.toLowerCase().includes(q)
  })

  async function handleAdd() {
    setAdding(true)
    try {
      await onAdd()
    } finally {
      setAdding(false)
    }
  }

  async function handleCopyPath(path: string) {
    await navigator.clipboard.writeText(path)
    setCopied(path)
    setTimeout(() => setCopied(null), 1500)
  }

  function openDropdown(path: string, e: React.MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    setDropdown({ path, rect })
  }

  function closeDropdown() {
    setDropdown(null)
  }

  async function selectVersion(path: string, version: string | null, source: string | null) {
    closeDropdown()
    await onSetJdk(path, version, source)
  }

  return (
    <div className="project-list">
      <div className="project-list__toolbar">
        <input
          className="project-list__filter"
          type="text"
          placeholder={t('projects.filterPlaceholder')}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        <button
          className="project-list__add-btn"
          onClick={handleAdd}
          disabled={adding}
        >
          + {t('projects.addProject')}
        </button>
      </div>

      {error ? (
        <div className="project-list__state" style={{ color: 'var(--color-danger)' }}>{error}</div>
      ) : loading ? (
        <div className="project-list__state">{t('projects.loading')}</div>
      ) : filtered.length === 0 ? (
        <div className="project-list__state">{filter ? t('projects.filterPlaceholder') : t('projects.empty')}</div>
      ) : (
        <div className="project-list__table-wrap">
          <table className="project-list__table">
            <colgroup>
              <col className="col-name" />
              <col className="col-path" />
              <col className="col-version" />
              <col className="col-actions" />
            </colgroup>
            <thead>
              <tr>
                <th>{t('projects.colName')}</th>
                <th>{t('projects.colPath')}</th>
                <th>{t('projects.colVersion')}</th>
                <th>{t('projects.colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(proj => {
                const name = projectName(proj.path)
                const isMissing = proj.jdkVersion !== null &&
                  !installed.some(j => j.version === proj.jdkVersion &&
                    (!proj.jdkSource || j.source === proj.jdkSource))
                const isOpen = dropdown?.path === proj.path
                const activeJdk = installed.find(j => j.version === proj.jdkVersion &&
                  (!proj.jdkSource || j.source === proj.jdkSource))
                const displayLabel = proj.jdkVersion
                  ? activeJdk
                    ? `${formatVersion(proj.jdkVersion)} · ${SOURCE_LABEL[activeJdk.source]}`
                    : formatVersion(proj.jdkVersion)
                  : t('projects.versionNotSet')

                return (
                  <tr key={proj.path}>
                    <td className="cell-name">{name}</td>
                    <td className="cell-path">
                      <span className="cell-path__text" title={proj.path}>{proj.path}</span>
                      <button
                        className="cell-path__copy"
                        onClick={() => handleCopyPath(proj.path)}
                        aria-label={t('projects.copyPath')}
                        title={copied === proj.path ? '✓' : t('projects.copyPath')}
                      >
                        {copied === proj.path ? '✓' : (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        )}
                      </button>
                    </td>
                    <td className="cell-version">
                      <div className={`cell-version__wrap${isMissing ? ' cell-version__wrap--missing' : ''}`}>
                        {isMissing && (
                          <span className="cell-version__warn" title={t('projects.versionMissing')}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                              <line x1="12" y1="9" x2="12" y2="13"/>
                              <line x1="12" y1="17" x2="12.01" y2="17"/>
                            </svg>
                          </span>
                        )}
                        <button
                          className={`version-select__trigger${isMissing ? ' version-select__trigger--missing' : ''}${isOpen ? ' version-select__trigger--open' : ''}`}
                          onClick={e => openDropdown(proj.path, e)}
                          aria-haspopup="listbox"
                          aria-expanded={isOpen}
                        >
                          <span className="version-select__label">{displayLabel}</span>
                          <svg className="version-select__chevron" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>
                      </div>
                    </td>
                    <td className="cell-actions">
                      <button
                        className="cell-actions__remove"
                        onClick={() => onRemove(proj.path)}
                        aria-label={t('projects.removeAriaLabel', { name })}
                      >
                        {t('projects.remove')}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Custom dropdown portal — fixed positioning avoids table overflow clipping */}
      {dropdown && (
        <>
          <div className="version-select__backdrop" onClick={closeDropdown} />
          <div
            className="version-select__menu"
            role="listbox"
            style={{
              top: dropdown.rect.bottom + 4,
              left: dropdown.rect.left,
              minWidth: dropdown.rect.width,
            }}
          >
            {(() => {
              const proj = projects.find(p => p.path === dropdown.path)
              if (!proj) return null
              const isMissing = proj.jdkVersion !== null &&
                !installed.some(j => j.version === proj.jdkVersion &&
                  (!proj.jdkSource || j.source === proj.jdkSource))
              return (
                <>
                  <div
                    role="option"
                    aria-selected={!proj.jdkVersion}
                    className={`version-select__option${!proj.jdkVersion ? ' version-select__option--active' : ''}`}
                    onClick={() => selectVersion(proj.path, null, null)}
                  >
                    {t('projects.versionNotSet')}
                  </div>
                  {isMissing && (
                    <div
                      role="option"
                      aria-selected={false}
                      aria-disabled="true"
                      className="version-select__option version-select__option--disabled"
                    >
                      {formatVersion(proj.jdkVersion!)} ({t('projects.versionMissing')})
                    </div>
                  )}
                  {[...installed].sort(sortDesc).map(jdk => (
                    <div
                      key={jdk.version}
                      role="option"
                      aria-selected={proj.jdkVersion === jdk.version && (!proj.jdkSource || proj.jdkSource === jdk.source)}
                      className={`version-select__option${proj.jdkVersion === jdk.version && (!proj.jdkSource || proj.jdkSource === jdk.source) ? ' version-select__option--active' : ''}`}
                      onClick={() => selectVersion(proj.path, jdk.version, jdk.source)}
                    >
                      {formatVersion(jdk.version)}
                      <span className="version-select__option-source">{SOURCE_LABEL[jdk.source]}</span>
                    </div>
                  ))}
                </>
              )
            })()}
          </div>
        </>
      )}
    </div>
  )
}
