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
}

describe('VersionItem', () => {
  it('renders version string and LTS badge', () => {
    render(<VersionItem {...defaultProps} />)
    expect(screen.getByText('21.0.3')).toBeInTheDocument()
    expect(screen.getByText('LTS')).toBeInTheDocument()
  })

  it('shows Install button for uninstalled version', () => {
    render(<VersionItem {...defaultProps} installed={undefined} />)
    expect(screen.getByRole('button', { name: 'Install' })).toBeInTheDocument()
  })

  it('shows Set Global and Uninstall buttons for installed version', async () => {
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
    const setGlobalBtn = screen.getByRole('button', { name: 'Set Global' })
    const uninstallBtn = screen.getByRole('button', { name: 'Uninstall' })
    expect(setGlobalBtn).toBeInTheDocument()
    expect(uninstallBtn).toBeInTheDocument()

    await user.click(setGlobalBtn)
    expect(onSetGlobal).toHaveBeenCalledWith('21.0.3')

    await user.click(uninstallBtn)
    expect(onUninstall).toHaveBeenCalledWith('21.0.3')
  })
})
