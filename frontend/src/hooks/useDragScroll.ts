import { useEffect, useRef } from 'react'

/**
 * Permite arrastrar con el ratón una fila con scroll horizontal (en táctil y trackpad
 * el scroll lateral ya es nativo). Evita que el arrastre dispare el clic de las tarjetas.
 */
export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let inicioX = 0
    let inicioScroll = 0
    let arrastrando = false
    let movido = false

    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return
      arrastrando = true
      movido = false
      inicioX = e.clientX
      inicioScroll = el.scrollLeft
    }
    const move = (e: PointerEvent) => {
      if (!arrastrando) return
      const dx = e.clientX - inicioX
      if (!movido && Math.abs(dx) > 6) {
        movido = true
        el.setPointerCapture(e.pointerId)
        el.classList.add('arrastrando')
      }
      if (movido) el.scrollLeft = inicioScroll - dx
    }
    const up = () => {
      arrastrando = false
      el.classList.remove('arrastrando')
    }
    const click = (e: MouseEvent) => {
      if (movido) {
        e.preventDefault()
        e.stopPropagation()
        movido = false
      }
    }

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('click', click, true)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('click', click, true)
    }
  }, [])

  return ref
}
