import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { VersionItem } from './VersionItem'
import type { JdkVersion, InstalledJdk } from '../lib/tauri'

const baseVersion: JdkVersion = {
  version: '21.0.3',
  major: 21,
  source: 'openjdk',
  isLts: true,
  downloadUrl: 'https://example.com/jdk-21.tar.gz',
  checksum: 'abc123',
  filename: 'jdk-21.tar.gz',
}

const installedJdk: InstalledJdk = {
  version: '21.0.3',
  source: 'openjdk',
  installedAt: '2026-04-14T00:00:00Z',
  path: '/home/user/.jdk/21.0.3',
}

const defaultProps = {
  version: baseVersion,
  installed: undefined,
  progress: undefined,
  isGlobal: false,
  onInstall: vi.fn(),
  onUninstall: vi.fn(),
  onSetGlobal: vi.fn(),
  onPause: vi.fn(),
  onStop: vi.fn(),
  onRetry: vi.fn(),
}

describe('VersionItem', () => {
  it('renders version string and LTS badge', () => {
    render(<VersionItem {...defaultProps} />)
    expect(screen.getByText('21.0.3')).toBeInTheDocument()
    expect(screen.getByText('LTS')).toBeInTheDocument()
  })

  it('shows Install button for uninstalled version', () => {
    render(<VersionItem {...defaultProps} installed={undefined} />)
    expect(screen.getByRole('button', { name: '安装' })).toBeInTheDocument()
  })

  it('shows More button for installed version and exposes apply/uninstall actions', async () => {
    const onSetGlobal = vi.fn()
    const onUninstall = vi.fn()
    const user = userEvent.setup()
    render(
      <VersionItem
        {...defaultProps}
        installed={installedJdk}
        onSetGlobal={onSetGlobal}
        onUninstall={onUninstall}
      />
    )

    // Dropdown is closed initially
    const moreBtn = screen.getByRole('button', { name: /更多/i })
    expect(moreBtn).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /应用/i })).not.toBeInTheDocument()

    // Open dropdown
    await user.click(moreBtn)
    expect(screen.getByRole('button', { name: /应用/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /卸载/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /应用/ }))
    expect(onSetGlobal).toHaveBeenCalledWith('21.0.3')

    // Reopen and click uninstall
    await user.click(moreBtn)
    await user.click(screen.getByRole('button', { name: /卸载/ }))
    expect(onUninstall).toHaveBeenCalledWith('21.0.3')
  })
})
