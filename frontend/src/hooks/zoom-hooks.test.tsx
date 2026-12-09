import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ESCALA_DOBLE } from '../lib/zoom'
import { useGestosZoom } from './useGestosZoom'
import { usePunteroFino } from './usePunteroFino'

afterEach(cleanup)

/** jsdom no implementa PointerEvent: se emula con MouseEvent, como en hooks.test.tsx. */
function puntero(el: Element, tipo: string, x: number, y: number, id = 1) {
  const e = new MouseEvent(tipo, { bubbles: true, clientX: x, clientY: y, button: 0 })
  Object.defineProperties(e, { pointerType: { value: 'touch' }, pointerId: { value: id } })
  fireEvent(el, e)
}

function Escenario({ onDeslizar }: { onDeslizar: (paso: 1 | -1) => void }) {
  const { vista, arrastre, reiniciar, manejadores } = useGestosZoom(onDeslizar)
  return (
    <div data-testid="escenario" {...manejadores}>
      <output data-testid="vista">{`${vista.escala} ${vista.x} ${vista.y} ${arrastre}`}</output>
      <button type="button" onClick={reiniciar}>
        Reiniciar
      </button>
    </div>
  )
}

function montar() {
  const onDeslizar = vi.fn()
  render(<Escenario onDeslizar={onDeslizar} />)
  const el = screen.getByTestId('escenario')
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 400, right: 300, bottom: 400, x: 0, y: 0, toJSON: () => ({}) })
  el.setPointerCapture = vi.fn()
  const vista = () => screen.getByTestId('vista').textContent
  return { el, onDeslizar, vista }
}

describe('useGestosZoom', () => {
  it('deslizar a la izquierda pasa a la foto siguiente y a la derecha a la anterior', () => {
    const { el, onDeslizar, vista } = montar()
    puntero(el, 'pointerdown', 200, 200)
    puntero(el, 'pointermove', 120, 205)
    expect(vista()).toBe('1 0 0 -80')
    puntero(el, 'pointerup', 120, 205)
    expect(onDeslizar).toHaveBeenLastCalledWith(1)
    expect(vista()).toBe('1 0 0 0')

    puntero(el, 'pointerdown', 100, 200)
    puntero(el, 'pointerup', 180, 200)
    expect(onDeslizar).toHaveBeenLastCalledWith(-1)
  })

  it('un arrastre corto o vertical no cambia de foto', () => {
    const { el, onDeslizar } = montar()
    puntero(el, 'pointerdown', 100, 100)
    puntero(el, 'pointerup', 130, 100)
    puntero(el, 'pointerdown', 100, 100)
    puntero(el, 'pointerup', 160, 300)
    expect(onDeslizar).not.toHaveBeenCalled()
  })

  it('doble toque amplía en el punto tocado y otro doble toque vuelve', () => {
    const { el, vista } = montar()
    const dobleToque = (x: number, y: number) => {
      for (let i = 0; i < 2; i++) {
        puntero(el, 'pointerdown', x, y)
        puntero(el, 'pointerup', x, y)
      }
    }
    dobleToque(190, 200) // 40 px a la derecha del centro
    expect(vista()).toBe(`${ESCALA_DOBLE} ${-40 * (ESCALA_DOBLE - 1)} 0 0`)
    dobleToque(150, 200)
    expect(vista()).toBe('1 0 0 0')
  })

  it('ampliada, arrastrar mueve la foto sin salirse ni cambiar de foto', () => {
    const { el, onDeslizar, vista } = montar()
    for (let i = 0; i < 2; i++) {
      puntero(el, 'pointerdown', 150, 200)
      puntero(el, 'pointerup', 150, 200)
    }
    puntero(el, 'pointerdown', 150, 200)
    puntero(el, 'pointermove', 1000, 210)
    expect(vista()).toBe(`${ESCALA_DOBLE} 225 10 0`)
    puntero(el, 'pointerup', 1000, 210)
    expect(onDeslizar).not.toHaveBeenCalled()
  })

  it('pellizcar con dos dedos amplía y soltar uno no cuenta como toque', () => {
    const { el, onDeslizar, vista } = montar()
    puntero(el, 'pointerdown', 100, 200, 1)
    puntero(el, 'pointerdown', 200, 200, 2)
    puntero(el, 'pointermove', 50, 200, 1)
    puntero(el, 'pointermove', 250, 200, 2)
    expect(vista()).toBe('2 0 0 0')
    puntero(el, 'pointerup', 250, 200, 2)
    puntero(el, 'pointerup', 50, 200, 1)
    expect(onDeslizar).not.toHaveBeenCalled()
    expect(vista()?.startsWith('2 ')).toBe(true)
  })

  it('cancelar o tocar un botón no deja el gesto a medias; reiniciar vuelve a 1', () => {
    const { el, vista } = montar()
    for (let i = 0; i < 2; i++) {
      puntero(el, 'pointerdown', 150, 200)
      puntero(el, 'pointerup', 150, 200)
    }
    puntero(el, 'pointerdown', 150, 200)
    puntero(el, 'pointercancel', 150, 200)
    puntero(el, 'pointermove', 300, 200)
    expect(vista()?.startsWith(`${ESCALA_DOBLE} `)).toBe(true)

    puntero(screen.getByRole('button', { name: 'Reiniciar' }), 'pointerdown', 10, 10)
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }))
    expect(vista()).toBe('1 0 0 0')
  })
})

describe('usePunteroFino', () => {
  it('sigue a la consulta de medios y se actualiza cuando cambia', () => {
    let avisar = () => {}
    const consulta = { matches: true, addEventListener: (_: string, f: () => void) => (avisar = f), removeEventListener: vi.fn() }
    vi.stubGlobal('matchMedia', vi.fn(() => consulta))
    const { result, unmount } = renderHook(() => usePunteroFino())
    expect(result.current).toBe(true)
    consulta.matches = false
    act(() => avisar())
    expect(result.current).toBe(false)
    unmount()
    expect(consulta.removeEventListener).toHaveBeenCalled()
  })

  it('sin matchMedia (entornos viejos) asume táctil', () => {
    vi.stubGlobal('matchMedia', undefined)
    const { result } = renderHook(() => usePunteroFino())
    expect(result.current).toBe(false)
  })
})
