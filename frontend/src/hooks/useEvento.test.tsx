import { act, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { useEvento } from './useEvento'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Fondo({ visible, alPulsar }: Readonly<{ visible: boolean; alPulsar: () => void }>) {
  const fondo = useRef<HTMLDivElement>(null)
  useEvento(fondo, 'click', alPulsar)
  return visible ? <div ref={fondo} /> : null
}

describe('useEvento', () => {
  it('escucha aunque el elemento aparezca después y suelta al desmontar', () => {
    const alPulsar = vi.fn()
    const caja = document.createElement('div')
    const raiz = createRoot(caja)
    act(() => raiz.render(<Fondo visible={false} alPulsar={alPulsar} />))
    act(() => raiz.render(<Fondo visible alPulsar={alPulsar} />))
    const fondo = caja.firstElementChild as HTMLDivElement

    fondo.click()
    expect(alPulsar).toHaveBeenCalledTimes(1)

    act(() => raiz.unmount())
    fondo.click()
    expect(alPulsar).toHaveBeenCalledTimes(1)
  })
})
