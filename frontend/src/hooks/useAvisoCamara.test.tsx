import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAvisoCamara } from './useAvisoCamara'

const { plataforma } = vi.hoisted(() => ({ plataforma: vi.fn() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: plataforma } }))

afterEach(cleanup)

function montar(en: string) {
  plataforma.mockReturnValue(en)
  const campo = document.createElement('input')
  const ref = { current: campo }
  const { result } = renderHook(() => useAvisoCamara(ref))
  const emitir = (tipo: string) => act(() => void campo.dispatchEvent(new Event(tipo)))
  return { result, emitir }
}

describe('useAvisoCamara', () => {
  it('en Android explica qué hacer si la cámara se cierra sin foto, y se borra al elegir una', () => {
    const { result, emitir } = montar('android')
    expect(result.current).toBe('')
    emitir('cancel')
    expect(result.current).toMatch(/Permisos/)
    emitir('change')
    expect(result.current).toBe('')
  })

  it('en la web y en iOS no dice nada', () => {
    const { result, emitir } = montar('web')
    emitir('cancel')
    expect(result.current).toBe('')
  })
})
