import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useCarga } from './useCarga'

describe('useCarga', () => {
  it('entrega los datos y permite reintentar', async () => {
    const pedir = vi.fn(async () => 'hola')
    const { result } = renderHook(() => useCarga(pedir, 'a'))
    expect(result.current.cargando).toBe(true)
    await waitFor(() => expect(result.current.datos).toBe('hola'))
    expect(result.current.fallo).toBe(false)
    await act(async () => result.current.reintentar())
    await waitFor(() => expect(pedir).toHaveBeenCalledTimes(2))
  })

  it('informa el fallo sin lanzar', async () => {
    const causa = new Error('sin red')
    const { result } = renderHook(() => useCarga(async () => Promise.reject(causa), 'a'))
    await waitFor(() => expect(result.current.fallo).toBe(true))
    expect(result.current.error).toBe(causa)
    expect(result.current.datos).toBeNull()
  })

  it('ignora la respuesta vieja si la clave cambió antes de que llegara', async () => {
    let soltarViejo: (v: string) => void = () => undefined
    const viejo = new Promise<string>((r) => (soltarViejo = r))
    const { result, rerender } = renderHook(({ clave }) => useCarga(() => (clave === 'a' ? viejo : Promise.resolve('nuevo')), clave), {
      initialProps: { clave: 'a' },
    })
    rerender({ clave: 'b' })
    await waitFor(() => expect(result.current.datos).toBe('nuevo'))
    await act(async () => soltarViejo('viejo'))
    expect(result.current.datos).toBe('nuevo')
  })
})
