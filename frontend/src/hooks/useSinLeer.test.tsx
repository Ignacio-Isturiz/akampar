import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as avisos from '../lib/avisos'
import { SesionContexto, type Sesion } from '../lib/sesion'
import { useSinLeer } from './useSinLeer'

afterEach(cleanup)

const conSesion = (usuario: Sesion['usuario']) =>
  function Envoltura({ children }: { children: ReactNode }) {
    return <SesionContexto.Provider value={{ usuario, abrir: vi.fn(), cerrar: vi.fn() }}>{children}</SesionContexto.Provider>
  }
const ana = { id: 'u1', nombre: 'Ana' } as NonNullable<Sesion['usuario']>

describe('useSinLeer', () => {
  it('sin sesión es 0 y no pregunta', () => {
    const contar = vi.spyOn(avisos, 'contarSinLeer')
    const { result } = renderHook(useSinLeer, { wrapper: conSesion(null) })
    expect(result.current).toBe(0)
    expect(contar).not.toHaveBeenCalled()
  })

  it('pide el total y lo refresca al volver a la app', async () => {
    const contar = vi.spyOn(avisos, 'contarSinLeer').mockResolvedValue(2)
    const { result } = renderHook(useSinLeer, { wrapper: conSesion(ana) })
    await act(async () => {})
    expect(result.current).toBe(2)

    contar.mockResolvedValue(5)
    await act(async () => void window.dispatchEvent(new Event('focus')))
    expect(result.current).toBe(5)

    // Un corte de red conserva lo que ya se sabía.
    contar.mockRejectedValue(new Error('sin red'))
    await act(async () => void window.dispatchEvent(new Event('online')))
    expect(result.current).toBe(5)
  })
})
