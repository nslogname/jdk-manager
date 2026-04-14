import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VersionList } from './VersionList'
import type { JdkVersion, InstalledJdk } from '../lib/tauri'

vi.mock('./VersionItem', () => ({
  VersionItem: ({ version }: { version: { version: string } }) => <li>{version.version}</li>,
}))

const makeVersion = (version: string, major: number, isLts: boolean): JdkVersion => ({
  version,
  major,
  source: 'openjdk',
  isLts,
  downloadUrl: `https://example.com/${version}.tar.gz`,
  checksum: 'abc123',
  filename: `${version}.tar.gz`,
})

const defaultVersions: JdkVersion[] = [
  makeVersion('21.0.3', 21, true),
  makeVersion('17.0.9', 17, true),
  makeVersion('22.0.1', 22, false),
]

const defaultInstalled: InstalledJdk[] = []

const defaultProps = {
  source: 'openjdk' as const,
  versions: defaultVersions,
  installed: defaultInstalled,
  globalVersion: null,
  progress: {},
  loading: false,
  refreshing: false,
  error: null,
  onSourceChange: vi.fn(),
  onInstall: vi.fn(),
  onUninstall: vi.fn(),
  onSetGlobal: vi.fn(),
  onRefresh: vi.fn(),
}

describe('VersionList', () => {
  it('renders source tabs and selects openjdk by default', () => {
    render(<VersionList {...defaultProps} />)

    const openjdkTab = screen.getByRole('tab', { name: 'OpenJDK' })
    const correttoTab = screen.getByRole('tab', { name: 'Corretto' })

    expect(openjdkTab).toBeInTheDocument()
    expect(correttoTab).toBeInTheDocument()
    expect(openjdkTab).toHaveAttribute('aria-selected', 'true')
    expect(correttoTab).toHaveAttribute('aria-selected', 'false')
  })

  it('filters to LTS only when lts filter is selected', async () => {
    const user = userEvent.setup()
    render(<VersionList {...defaultProps} />)

    // Initially all 3 versions are shown
    expect(screen.getByText('21.0.3')).toBeInTheDocument()
    expect(screen.getByText('17.0.9')).toBeInTheDocument()
    expect(screen.getByText('22.0.1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'lts' }))

    // Only LTS versions should remain
    expect(screen.getByText('21.0.3')).toBeInTheDocument()
    expect(screen.getByText('17.0.9')).toBeInTheDocument()
    expect(screen.queryByText('22.0.1')).not.toBeInTheDocument()
  })

  it('shows loading state when loading prop is true', () => {
    render(<VersionList {...defaultProps} loading={true} />)

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByText('21.0.3')).not.toBeInTheDocument()
  })
})
