import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { StatusBar } from './StatusBar'

const defaultProps = {
  globalVersion: null,
  shimInPath: true,
  pathExportLine: 'export PATH="/usr/local/bin/jdk:$PATH"',
  theme: 'dark' as const,
  onInstallShim: vi.fn(),
  onSetTheme: vi.fn(),
}

describe('StatusBar', () => {
  it('renders global version when set', () => {
    render(<StatusBar {...defaultProps} globalVersion="21.0.3" />)
    expect(screen.getByText('21.0.3')).toBeInTheDocument()
  })

  it('shows PATH warning when shimInPath is false', () => {
    render(<StatusBar {...defaultProps} shimInPath={false} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Install shim')).toBeInTheDocument()
    expect(screen.getByText(defaultProps.pathExportLine)).toBeInTheDocument()
  })

  it('calls onSetTheme when a theme button is clicked', async () => {
    const onSetTheme = vi.fn()
    const user = userEvent.setup()
    render(<StatusBar {...defaultProps} onSetTheme={onSetTheme} />)
    await user.click(screen.getByRole('button', { name: 'light theme' }))
    expect(onSetTheme).toHaveBeenCalledWith('light')
  })
})
