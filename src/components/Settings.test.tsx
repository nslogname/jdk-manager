import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Settings } from './Settings'

const defaultProps = {
  shimInstalled: true,
  shimInPath: true,
  pathExportLine: 'export PATH="$HOME/.jdkm/shims:$PATH"',
  theme: 'dark' as const,
  onInstallShim: vi.fn(),
  onClose: vi.fn(),
  installDir: null,
  onPickDir: vi.fn(),
  onResetDir: vi.fn(),
  closeBehavior: 'quit' as const,
  onSetCloseBehavior: vi.fn(),
  update: {
    currentVersion: '0.2.0',
    info: null,
    checking: false,
    error: null,
    check: vi.fn(),
    openReleasePage: vi.fn(),
  },
}

describe('Settings', () => {
  it('renders shim installed indicator when shimInstalled is true', () => {
    render(<Settings {...defaultProps} shimInstalled={true} />)
    expect(screen.getByText('✓ 已安装')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /install shim/i })).not.toBeInTheDocument()
  })

  it('shows install shim button when shimInstalled is false', () => {
    render(<Settings {...defaultProps} shimInstalled={false} />)
    expect(screen.getByText('✗ 未安装')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '安装 Shim' })).toBeInTheDocument()
  })

  it('copies the PATH command to the clipboard', async () => {
    const user = userEvent.setup()
    render(<Settings {...defaultProps} shimInPath={false} />)
    await user.click(screen.getByRole('button', { name: '复制' }))
    expect(await navigator.clipboard.readText()).toBe(defaultProps.pathExportLine)
  })

  it('shows the current version and checks for updates on click', async () => {
    const check = vi.fn()
    const user = userEvent.setup()
    render(<Settings {...defaultProps} update={{ ...defaultProps.update, check }} />)
    expect(screen.getByText('当前版本 v0.2.0')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '检查更新' }))
    expect(check).toHaveBeenCalledOnce()
  })

  it('offers the download page when a newer version exists', async () => {
    const openReleasePage = vi.fn()
    const info = { currentVersion: '0.2.0', latestVersion: '0.3.0', hasUpdate: true }
    const user = userEvent.setup()
    render(<Settings {...defaultProps} update={{ ...defaultProps.update, info, openReleasePage }} />)
    expect(screen.getByText('发现新版本 v0.3.0')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '前往下载' }))
    expect(openReleasePage).toHaveBeenCalledOnce()
  })

  it('shows up-to-date and error states', () => {
    const info = { currentVersion: '0.2.0', latestVersion: '0.2.0', hasUpdate: false }
    const { rerender } = render(<Settings {...defaultProps} update={{ ...defaultProps.update, info }} />)
    expect(screen.getByText('已是最新版本')).toBeInTheDocument()
    rerender(<Settings {...defaultProps} update={{ ...defaultProps.update, error: 'timeout' }} />)
    expect(screen.getByText('检查更新失败：timeout')).toBeInTheDocument()
  })

})
