import { act, renderHook } from '@testing-library/react'
import type { SubmitEvent } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFormulario } from './useFormulario'

type Valores = { nombre: string; acepta: boolean }
const validar = (v: Valores) => ({ nombre: v.nombre ? undefined : 'Escribe tu nombre.' })
const montar = () => renderHook(() => useFormulario<Valores>({ nombre: '', acepta: false }, validar))
const evento = () => {
  const form = document.createElement('form')
  return { preventDefault: vi.fn(), currentTarget: form } as unknown as SubmitEvent<HTMLFormElement>
}

describe('useFormulario', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra el error solo después de una pausa', () => {
    const { result } = montar()
    act(() => result.current.cambiar('nombre', ''))
    expect(result.current.error('nombre')).toBeUndefined()

    act(() => vi.advanceTimersByTime(700))
    expect(result.current.error('nombre')).toBe('Escribe tu nombre.')
  })

  it('marca de inmediato las casillas y permite reiniciar', () => {
    const { result } = montar()
    act(() => result.current.cambiar('acepta', true))
    expect(result.current.ok('acepta')).toBe(true)

    act(() => result.current.reiniciar({ nombre: 'Ana' }))
    expect(result.current.valores).toEqual({ nombre: 'Ana', acepta: false })
    expect(result.current.ok('acepta')).toBe(false)
  })

  it('no envía si hay errores', async () => {
    const accion = vi.fn()
    const { result } = montar()

    await act(() => result.current.enviar(accion)(evento()))
    act(() => vi.runAllTimers())

    expect(accion).not.toHaveBeenCalled()
    expect(result.current.error('nombre')).toBeDefined()
  })

  it('envía los valores válidos y muestra el error del servidor', async () => {
    const accion = vi.fn().mockRejectedValue(new Error('x'))
    const { result } = montar()
    act(() => result.current.cambiar('nombre', 'Ana'))

    await act(() => result.current.enviar(accion)(evento()))

    expect(accion).toHaveBeenCalledWith({ nombre: 'Ana', acepta: false })
    expect(result.current.errorGeneral).toContain('Algo salió mal')
    expect(result.current.enviando).toBe(false)
  })
})
