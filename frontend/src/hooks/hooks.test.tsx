import { act, fireEvent, render, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCuentaAtras } from './useCuentaAtras'
import { useDocumentTitle } from './useDocumentTitle'
import { useDragScroll } from './useDragScroll'
import { usePasoCorreo } from './usePasoCorreo'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

afterEach(() => {
  vi.useRealTimers()
})

describe('hooks', () => {
  it('useCuentaAtras descuenta y se reinicia', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useCuentaAtras(2))
    act(() => vi.advanceTimersByTime(1000))
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current[0]).toBe(0)

    act(() => result.current[1]())
    expect(result.current[0]).toBe(2)
  })

  it('useDocumentTitle cambia el título', () => {
    renderHook(() => useDocumentTitle('Favoritos'))
    expect(document.title).toBe('Favoritos')
  })

  it('usePasoCorreo avanza al paso del correo', () => {
    const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>
    const { result } = renderHook(() => usePasoCorreo(), { wrapper })
    expect(result.current.enCorreo).toBe(false)

    act(() => result.current.irACorreo())
    expect(result.current.enCorreo).toBe(true)
  })

  it('usePrefersReducedMotion sigue la preferencia del sistema', () => {
    const quitar = vi.fn()
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: quitar }))

    const { result, unmount } = renderHook(() => usePrefersReducedMotion())
    expect(result.current).toBe(true)

    unmount()
    expect(quitar).toHaveBeenCalled()
  })

  it('useDragScroll arrastra con el ratón y anula el clic posterior', () => {
    const alHacerClic = vi.fn()
    function Fila() {
      const ref = useDragScroll<HTMLDivElement>()
      return (
        <div ref={ref} data-testid="fila" onClick={alHacerClic}>
          tarjeta
        </div>
      )
    }
    const { getByTestId, unmount } = render(<Fila />)
    const fila = getByTestId('fila')
    Object.defineProperties(fila, { scrollWidth: { value: 500 }, clientWidth: { value: 100 } })
    fila.setPointerCapture = vi.fn()
    // jsdom no implementa PointerEvent: se emula con MouseEvent.
    const puntero = (tipo: string, x: number) => {
      const e = new MouseEvent(tipo, { bubbles: true, clientX: x, button: 0 })
      Object.defineProperties(e, { pointerType: { value: 'mouse' }, pointerId: { value: 1 } })
      fireEvent(fila, e)
    }

    puntero('pointermove', 10)
    puntero('pointerdown', 100)
    puntero('pointermove', 50)
    expect(fila.scrollLeft).toBe(50)
    expect(fila.classList.contains('arrastrando')).toBe(true)
    puntero('pointerup', 50)

    fireEvent.click(fila)
    expect(alHacerClic).not.toHaveBeenCalled()
    fireEvent.click(fila)
    expect(alHacerClic).toHaveBeenCalledOnce()
    unmount()
  })
})
