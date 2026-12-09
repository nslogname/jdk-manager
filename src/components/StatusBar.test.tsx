import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { StatusBar } from './StatusBar'

const defaultProps = {
  globalVersion: null,
  globalSource: null,
  shimInstalled: true,
  shimInPath: true,
  pathExportLine: 'export PATH="/usr/local/bin/jdk:$PATH"',
  theme: 'dark' as const,
  onInstallShim: vi.fn(),
  onSetTheme: vi.fn(),
  onOpenSettings: vi.fn(),
  newVersion: null,
  onOpenRelease: vi.fn(),
}

describe('StatusBar', () => {
  it('says the global JDK is not set when none is selected', () => {
    render(<StatusBar {...defaultProps} />)
    expect(screen.getByText('未设置全局 JDK')).toBeInTheDocument()
  })

  it('renders global version when set', () => {
    render(<StatusBar {...defaultProps} globalVersion="21.0.3" />)
    expect(screen.getByText('21.0.3')).toBeInTheDocument()
  })

  it('shows Install shim button when shimInstalled is false', () => {
    render(<StatusBar {...defaultProps} shimInstalled={false} shimInPath={false} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('安装 Shim')).toBeInTheDocument()
  })

  it('shows PATH export line when installed but not in PATH', () => {
    render(<StatusBar {...defaultProps} shimInstalled={true} shimInPath={false} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(defaultProps.pathExportLine)).toBeInTheDocument()
    expect(screen.queryByText('Install shim')).not.toBeInTheDocument()
  })

  it('copies the PATH command to the clipboard', async () => {
    const user = userEvent.setup()
    render(<StatusBar {...defaultProps} shimInstalled={true} shimInPath={false} />)
    await user.click(screen.getByRole('button', { name: '复制' }))
    expect(await navigator.clipboard.readText()).toBe(defaultProps.pathExportLine)
    expect(screen.getByRole('button', { name: '已复制' })).toBeInTheDocument()
  })

  it('adds to PATH automatically via onInstallShim', async () => {
    const onInstallShim = vi.fn()
    const user = userEvent.setup()
    render(<StatusBar {...defaultProps} shimInPath={false} onInstallShim={onInstallShim} />)
    await user.click(screen.getByRole('button', { name: '自动添加' }))
    expect(onInstallShim).toHaveBeenCalledOnce()
  })

  it('shows a new-version badge that opens the release page', async () => {
    const onOpenRelease = vi.fn()
    const user = userEvent.setup()
    render(<StatusBar {...defaultProps} newVersion="0.3.0" onOpenRelease={onOpenRelease} />)
    await user.click(screen.getByRole('button', { name: '新版本 v0.3.0' }))
    expect(onOpenRelease).toHaveBeenCalledOnce()
  })

  it('hides the new-version badge when up to date', () => {
    render(<StatusBar {...defaultProps} />)
    expect(screen.queryByText(/新版本/)).not.toBeInTheDocument()
  })

  it('calls onSetTheme when a theme option is selected', async () => {
    const onSetTheme = vi.fn()
    const user = userEvent.setup()
    render(<StatusBar {...defaultProps} onSetTheme={onSetTheme} />)
    // Open theme dropdown (trigger label = current theme "深色")
    await user.click(screen.getByRole('button', { name: '深色' }))
    await user.click(screen.getByRole('option', { name: '浅色' }))
    expect(onSetTheme).toHaveBeenCalledWith('light')
  })
})
