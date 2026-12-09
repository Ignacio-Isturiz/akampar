import { useRef, useState, type PointerEvent } from 'react'
import { alternarDoble, distancia, limitar, pellizcar, VISTA_INICIAL, type Vista } from '../lib/zoom'

type Punto = { x: number; y: number }

/** Movimiento máximo (px) para que un toque cuente como toque y no como arrastre. */
const TOQUE = 10
/** Tiempo (ms) y distancia (px) entre dos toques para contar como doble toque. */
const DOBLE_MS = 300
const DOBLE_PX = 30
/** Arrastre horizontal mínimo (px) para pasar de foto cuando no está ampliada. */
const DESLIZAR = 50

type Inicio = { punto: Punto; vista: Vista; dist: number }

/**
 * Gestos del visor con Pointer Events (dedo y ratón por igual):
 * pellizcar amplía, doble toque/doble clic alterna 1× ↔ 2,5×, arrastrar mueve la foto ampliada y,
 * sin ampliar, deslizar a los lados llama a `onDeslizar(±1)`.
 */
export function useGestosZoom(onDeslizar: (paso: 1 | -1) => void) {
  const [vista, setVista] = useState<Vista>(VISTA_INICIAL)
  const [arrastre, setArrastre] = useState(0)
  const dedos = useRef(new Map<number, Punto>())
  const inicio = useRef<Inicio | null>(null)
  const ultimoToque = useRef<{ t: number; p: Punto } | null>(null)

  const caja = (e: PointerEvent<HTMLElement>) => e.currentTarget.getBoundingClientRect()
  const puntos = () => [...dedos.current.values()]

  const reiniciar = () => {
    setVista(VISTA_INICIAL)
    setArrastre(0)
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    // Los botones dentro de la foto (flechas) se usan normal: capturar el puntero les robaría el clic.
    if ((e.target as Element).closest('button')) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const [a, b] = puntos()
    inicio.current = { punto: a, vista, dist: b ? distancia(a, b) : 0 }
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!dedos.current.has(e.pointerId) || !inicio.current) return
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const [a, b] = puntos()
    const i = inicio.current
    if (b) return setVista(pellizcar(i.vista, i.dist, distancia(a, b), caja(e)))
    const dx = a.x - i.punto.x
    const dy = a.y - i.punto.y
    if (i.vista.escala > 1) setVista(limitar({ ...i.vista, x: i.vista.x + dx, y: i.vista.y + dy }, caja(e)))
    else setArrastre(dx)
  }

  const tocar = (e: PointerEvent<HTMLElement>, p: Punto) => {
    const ahora = e.timeStamp
    const previo = ultimoToque.current
    if (previo && ahora - previo.t < DOBLE_MS && distancia(previo.p, p) < DOBLE_PX) {
      ultimoToque.current = null
      const r = caja(e)
      return setVista(alternarDoble(vista, { x: p.x - r.left - r.width / 2, y: p.y - r.top - r.height / 2 }, r))
    }
    ultimoToque.current = { t: ahora, p }
  }

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const i = inicio.current
    const p = dedos.current.has(e.pointerId) ? { x: e.clientX, y: e.clientY } : undefined
    const varios = dedos.current.size > 1
    dedos.current.delete(e.pointerId)
    setArrastre(0)
    // Al levantar uno de dos dedos, el que queda sigue moviendo desde la vista actual.
    const [resto] = puntos()
    inicio.current = resto ? { punto: resto, vista, dist: 0 } : null
    if (!i || !p || varios) return
    const dx = p.x - i.punto.x
    const dy = p.y - i.punto.y
    if (Math.hypot(dx, dy) < TOQUE) return tocar(e, p)
    if (i.vista.escala === 1 && Math.abs(dx) > DESLIZAR && Math.abs(dx) > Math.abs(dy)) onDeslizar(dx < 0 ? 1 : -1)
  }

  const onPointerCancel = (e: PointerEvent<HTMLElement>) => {
    dedos.current.delete(e.pointerId)
    inicio.current = null
    setArrastre(0)
  }

  return {
    vista,
    arrastre,
    reiniciar,
    manejadores: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  }
}
