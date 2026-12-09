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

})
