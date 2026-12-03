import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { useCatalogo } from './useCatalogo'

const envoltura = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>

describe('useCatalogo', () => {
  it('pide al entrar y permite reintentar', async () => {
    const pedir = vi.fn(async () => Response.json([]))
    vi.stubGlobal('fetch', pedir)
    const { result, unmount } = renderHook(useCatalogo, { wrapper: envoltura })
    await waitFor(() => expect(result.current.categorias).toEqual([]))
    await act(async () => result.current.reintentar())
    expect(pedir.mock.calls.length).toBeGreaterThanOrEqual(2)
    await act(async () => void window.dispatchEvent(new Event('online')))
    unmount()
  })
})
