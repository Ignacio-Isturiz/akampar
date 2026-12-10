import { renderHook, waitFor } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SesionContexto } from '../lib/sesion'
import { useSugerencias } from './useSugerencias'
import { useValoresUsados } from './useValoresUsados'

const { sugerir, valoresUsados } = vi.hoisted(() => ({ sugerir: vi.fn(), valoresUsados: vi.fn() }))
vi.mock('../lib/publicaciones', () => ({ sugerir, valoresUsados }))

const respuesta = (texto: string) => ({ busquedas: [texto], categorias: [], publicaciones: [] })

beforeEach(() => {
  sugerir.mockReset()
  valoresUsados.mockReset()
})

describe('useSugerencias', () => {
  it('no pregunta con menos de dos letras ni con el campo cerrado', async () => {
    renderHook(() => useSugerencias('b', true))
    renderHook(() => useSugerencias('bici', false))
    await new Promise((r) => setTimeout(r, 300))
    expect(sugerir).not.toHaveBeenCalled()
  })

  it('espera la pausa, pregunta una sola vez por lo último escrito y entrega la respuesta', async () => {
    sugerir.mockImplementation(async (q: string) => respuesta(q))
    const { result, rerender } = renderHook(({ q }) => useSugerencias(q, true), { initialProps: { q: 'bi' } })
    rerender({ q: 'bic' })
    rerender({ q: 'bici ' })
    expect(result.current.buscando).toBe(true)
    await waitFor(() => expect(result.current.sugerencias?.busquedas).toEqual(['bici']))
    expect(sugerir).toHaveBeenCalledTimes(1)
    expect(result.current.buscando).toBe(false)
  })

  it('cancela la petición anterior al seguir escribiendo', async () => {
    const señales: AbortSignal[] = []
    sugerir.mockImplementation((q: string, signal: AbortSignal) => {
      señales.push(signal)
      return q === 'bic' ? new Promise(() => undefined) : Promise.resolve(respuesta(q))
    })
    const { result, rerender } = renderHook(({ q }) => useSugerencias(q, true), { initialProps: { q: 'bic' } })
    await waitFor(() => expect(sugerir).toHaveBeenCalledTimes(1))
    rerender({ q: 'bici' })
    expect(señales[0].aborted).toBe(true)
    await waitFor(() => expect(result.current.sugerencias?.busquedas).toEqual(['bici']))
  })

  it('sin zona elegida busca alrededor de la ciudad del perfil', async () => {
    sugerir.mockImplementation(async (q: string) => respuesta(q))
    const sesion = { usuario: { ciudad: 'Medellín' } } as ComponentProps<typeof SesionContexto>['value']
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SesionContexto value={sesion}>{children}</SesionContexto>
    )
    renderHook(() => useSugerencias('carpa', true), { wrapper })
    await waitFor(() => expect(sugerir).toHaveBeenCalled())
    expect(sugerir.mock.calls[0][2]).toMatchObject({ origen: 'lugar' })
  })

  it('sin conexión no muestra nada', async () => {
    sugerir.mockRejectedValue(new Error('sin red'))
    const { result } = renderHook(() => useSugerencias('bici', true))
    await waitFor(() => expect(result.current.buscando).toBe(false))
    expect(result.current.sugerencias).toBeNull()
  })
})

describe('useValoresUsados', () => {
  it('ofrece lo ya usado salvo lo que ya está escrito tal cual', async () => {
    valoresUsados.mockResolvedValue(['Trek', 'Trek Bikes'])
    const { result } = renderHook(() => useValoresUsados('a1', 'Trek', true))
    await waitFor(() => expect(result.current).toEqual(['Trek Bikes']))
    expect(valoresUsados).toHaveBeenCalledWith('a1', 'Trek', expect.any(AbortSignal))
  })

  it('inactivo (sin foco o sin ser filtro) no pregunta nada', async () => {
    const { result } = renderHook(() => useValoresUsados('a1', 'tr', false))
    await new Promise((r) => setTimeout(r, 300))
    expect(valoresUsados).not.toHaveBeenCalled()
    expect(result.current).toEqual([])
  })

  it('sin conexión se queda sin sugerencias', async () => {
    valoresUsados.mockRejectedValue(new Error('sin red'))
    const { result } = renderHook(() => useValoresUsados('a1', 'tr', true))
    await waitFor(() => expect(valoresUsados).toHaveBeenCalled())
    expect(result.current).toEqual([])
  })
})
