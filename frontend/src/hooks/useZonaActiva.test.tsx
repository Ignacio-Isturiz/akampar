import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Usuario } from '../lib/auth'
import { SesionContexto } from '../lib/sesion'
import { borrarZona, elegirZona } from '../lib/zona'
import { useZonaActiva } from './useZonaActiva'

const con = (ciudad: string | null) =>
  function Proveedor({ children }: { children: ReactNode }) {
    const usuario = { id: '1', nombre: 'Ana', correo: 'a@b.com', ciudad } as unknown as Usuario
    return <SesionContexto.Provider value={{ usuario, abrir: vi.fn(), cerrar: vi.fn() }}>{children}</SesionContexto.Provider>
  }

beforeEach(() => borrarZona())
afterEach(cleanup)

describe('useZonaActiva', () => {
  it('sin elegir ni sesión no hay zona', () => {
    expect(renderHook(() => useZonaActiva()).result.current.zona).toBeNull()
  })

  it('con sesión usa el centro de la ciudad del perfil', () => {
    const { result } = renderHook(() => useZonaActiva(), { wrapper: con('medellin') })
    expect(result.current.zona).toMatchObject({ nombre: 'Medellín', origen: 'lugar' })
  })

  it('lo elegido manda sobre la ciudad del perfil', () => {
    const { result } = renderHook(() => useZonaActiva(), { wrapper: con('medellin') })
    act(() => elegirZona({ lat: 6.24, lon: -75.59, nombre: 'Laureles', origen: 'lugar' }))
    expect(result.current.zona?.nombre).toBe('Laureles')
  })
})
