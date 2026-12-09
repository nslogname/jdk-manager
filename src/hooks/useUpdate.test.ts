import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest'
import { useUpdate } from './useUpdate'
import { api } from '../lib/tauri'

vi.mock('../lib/tauri', () => ({
  api: {
    getAppVersion: vi.fn(),
    checkUpdate: vi.fn(),
    openReleasePage: vi.fn(),
  },
}))

const m = api as unknown as Record<keyof typeof api, Mock>
const info = { currentVersion: '0.2.0', latestVersion: '0.3.0', hasUpdate: true }

describe('useUpdate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    m.getAppVersion.mockResolvedValue('0.2.0')
    m.checkUpdate.mockResolvedValue(info)
    m.openReleasePage.mockResolvedValue(undefined)
  })

  it('checks for updates on mount', async () => {
    const { result } = renderHook(() => useUpdate())
    await waitFor(() => expect(result.current.info).toEqual(info))
    expect(result.current.currentVersion).toBe('0.2.0')
    expect(result.current.error).toBeNull()
    expect(m.checkUpdate).toHaveBeenCalledOnce()
  })

  it('exposes the error when the check fails and clears it on retry', async () => {
    m.checkUpdate.mockRejectedValueOnce('network down')
    const { result } = renderHook(() => useUpdate())
    await waitFor(() => expect(result.current.error).toBe('network down'))
    expect(result.current.info).toBeNull()

    await act(() => result.current.check())
    expect(result.current.error).toBeNull()
    expect(result.current.info).toEqual(info)
  })
})
