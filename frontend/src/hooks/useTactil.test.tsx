import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTactil } from './useTactil'

const simular = (tactil: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: tactil, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )

describe('useTactil', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([true, false])('refleja (pointer: coarse) = %s', (tactil) => {
    simular(tactil)
    expect(renderHook(() => useTactil()).result.current).toBe(tactil)
    expect(window.matchMedia).toHaveBeenCalledWith('(pointer: coarse)')
  })
})
