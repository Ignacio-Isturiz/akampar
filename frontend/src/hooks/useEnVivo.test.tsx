import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useChatsSinLeer } from './useChatsSinLeer'
import { useEnVivo } from './useEnVivo'

const { chatsSinLeer, sesion, escuchas } = vi.hoisted(() => ({
  chatsSinLeer: vi.fn(),
  sesion: { usuario: null as { id: string } | null },
  escuchas: new Set<() => void>(),
}))
const escuchar = (oyente: () => void) => {
  escuchas.add(oyente)
  return () => void escuchas.delete(oyente)
}
vi.mock('../lib/actualizacion', () => ({ mantenerAlDia: (f: () => void) => escuchar(f) }))
vi.mock('../lib/avisos', () => ({ alLlegarAviso: () => () => {} }))
vi.mock('../lib/chat', () => ({ chatsSinLeer, alCambiarChats: () => () => {} }))
vi.mock('../lib/sesion', () => ({ useSesion: () => sesion }))

const tocaRefrescar = () => act(async () => escuchas.forEach((f) => f()))

beforeEach(() => {
  chatsSinLeer.mockReset()
  sesion.usuario = null
})
afterEach(() => {
  cleanup()
  escuchas.clear()
})

describe('useEnVivo', () => {
  it('carga, refresca solo y conserva lo visto si un refresco falla', async () => {
    const cargar = vi.fn().mockResolvedValueOnce('uno').mockResolvedValueOnce('dos').mockRejectedValueOnce(new Error('sin red'))
    const { result } = renderHook(() => useEnVivo(cargar, 'c1', 1000))
    expect(result.current.cargando).toBe(true)
    await waitFor(() => expect(result.current.datos).toBe('uno'))
    await tocaRefrescar()
    expect(result.current.datos).toBe('dos')
    await tocaRefrescar()
    expect(result.current.datos).toBe('dos')
    expect(result.current.error).toBeUndefined()
  })

  it('informa el fallo si no hay nada que mostrar', async () => {
    const fallo = new Error('sin red')
    const cargar = vi.fn().mockRejectedValue(fallo)
    const { result } = renderHook(() => useEnVivo(cargar, 'c1', 1000))
    await waitFor(() => expect(result.current.error).toBe(fallo))
    expect(result.current.datos).toBeNull()
  })

  it('una respuesta lenta no pisa a una más nueva', async () => {
    let soltar: (v: string) => void = () => {}
    const cargar = vi
      .fn()
      .mockImplementationOnce(() => new Promise<string>((r) => (soltar = r)))
      .mockResolvedValueOnce('nueva')
    const { result } = renderHook(() => useEnVivo(cargar, 'c1', 1000))
    await tocaRefrescar()
    await act(async () => soltar('vieja'))
    expect(result.current.datos).toBe('nueva')
  })

  it('con una red más lenta que el intervalo, el chat carga igual', async () => {
    const pendientes: ((v: string) => void)[] = []
    const cargar = vi.fn(() => new Promise<string>((r) => pendientes.push(r)))
    const { result } = renderHook(() => useEnVivo(cargar, 'c1', 1000))
    await tocaRefrescar()
    await act(async () => pendientes[0]('primera'))
    expect(result.current.datos).toBe('primera')
  })

  it('con la clave vacía no pide nada', () => {
    const cargar = vi.fn()
    const { result } = renderHook(() => useEnVivo(cargar, '', 1000))
    expect(cargar).not.toHaveBeenCalled()
    expect(result.current.cargando).toBe(false)
  })
})

describe('useChatsSinLeer', () => {
  it('sin sesión es cero y no pregunta', () => {
    const { result } = renderHook(() => useChatsSinLeer())
    expect(result.current).toBe(0)
    expect(chatsSinLeer).not.toHaveBeenCalled()
  })

  it('con sesión cuenta y se mantiene al día', async () => {
    sesion.usuario = { id: 'u1' }
    chatsSinLeer.mockResolvedValueOnce(2).mockRejectedValueOnce(new Error('sin red'))
    const { result } = renderHook(() => useChatsSinLeer())
    await waitFor(() => expect(result.current).toBe(2))
    await tocaRefrescar()
    expect(result.current).toBe(2)
  })
})
