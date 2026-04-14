import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Settings } from './Settings'
import type { InstalledJdk } from '../lib/tauri'

const installedJdks: InstalledJdk[] = [
  {
    version: '21.0.3',
    source: 'openjdk',
    installedAt: '2026-04-14T00:00:00Z',
    path: '/Users/user/.jdkm/versions/21.0.3',
  },
  {
    version: '17.0.10',
    source: 'corretto',
    installedAt: '2026-04-13T00:00:00Z',
    path: '/Users/user/.jdkm/versions/17.0.10',
  },
]

const defaultProps = {
  installed: installedJdks,
  shimInstalled: true,
  shimInPath: true,
  pathExportLine: 'export PATH="$HOME/.jdkm/shims:$PATH"',
  theme: 'dark' as const,
  onInstallShim: vi.fn(),
  onUninstall: vi.fn(),
  onClose: vi.fn(),
}

describe('Settings', () => {
  it('renders shim installed indicator when shimInstalled is true', () => {
    render(<Settings {...defaultProps} shimInstalled={true} />)
    expect(screen.getByText('✓ Installed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /install shim/i })).not.toBeInTheDocument()
  })

  it('shows install shim button when shimInstalled is false', () => {
    render(<Settings {...defaultProps} shimInstalled={false} />)
    expect(screen.getByText('✗ Not installed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /install shim/i })).toBeInTheDocument()
  })

  it('renders installed JDK list with remove buttons', async () => {
    const onUninstall = vi.fn()
    const user = userEvent.setup()
    render(<Settings {...defaultProps} onUninstall={onUninstall} />)

    expect(screen.getByText('21.0.3')).toBeInTheDocument()
    expect(screen.getByText('17.0.10')).toBeInTheDocument()

    const removeBtn = screen.getByRole('button', { name: /uninstall jdk 21\.0\.3/i })
    await user.click(removeBtn)
    expect(onUninstall).toHaveBeenCalledWith('21.0.3')
  })
})
