/**
 * TabBar — top-level navigation tabs switching between main views.
 */
import { useTranslation } from 'react-i18next'
import './TabBar.css'

export type MainTab = 'versions' | 'projects' | 'installed'

interface TabBarProps {
  activeTab: MainTab
  onTabChange: (tab: MainTab) => void
}

export function TabBar({ activeTab, onTabChange }: TabBarProps) {
  const { t } = useTranslation()
  const tabs: { id: MainTab; label: string }[] = [
    { id: 'versions', label: t('tabs.versions') },
    { id: 'installed', label: t('tabs.installed') },
    { id: 'projects', label: t('tabs.projects') },
  ]

  return (
    <nav className="tab-bar" role="tablist" aria-label="Main navigation">
      {tabs.map(tab => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          className={`tab-bar__tab${activeTab === tab.id ? ' tab-bar__tab--active' : ''}`}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}
