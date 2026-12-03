import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { colocar, destino } from '../lib/orden'

/**
 * Reordenar arrastrando desde un asa, con ratón o con el dedo; con teclado, flechas arriba y abajo.
 * `onMover` recibe la posición nueva (desde 1) y no debe rechazar.
 */
export function useArrastre<T extends { id: string }>(filas: T[], onMover: (fila: T, posicion: number) => Promise<void>) {
  const [previa, setPrevia] = useState<{ id: string; indice: number } | null>(null)
  const nodos = useRef(new Map<string, HTMLElement>())
  const escucha = useRef<AbortController | null>(null)
  const ocupado = useRef(false)
  useEffect(() => () => escucha.current?.abort(), [])

  const soltar = async (fila: T, indice: number) => {
    if (indice === filas.indexOf(fila)) return setPrevia(null)
    // Se deja donde se soltó mientras el servidor confirma.
    ocupado.current = true
    setPrevia({ id: fila.id, indice })
    await onMover(fila, indice + 1)
    ocupado.current = false
    setPrevia(null)
  }

  const medios = (excepto: string) =>
    filas.flatMap((f) => {
      const caja = f.id === excepto ? undefined : nodos.current.get(f.id)?.getBoundingClientRect()
      return caja ? [caja.top + caja.height / 2] : []
    })

  const empezar = (fila: T) => (ev: PointerEvent) => {
    if (ocupado.current || ev.button !== 0) return
    ev.preventDefault()
    escucha.current?.abort()
    const control = new AbortController()
    escucha.current = control
    const { signal } = control
    let indice = filas.indexOf(fila)
    setPrevia({ id: fila.id, indice })
    const mover = (e: globalThis.PointerEvent) => {
      indice = destino(medios(fila.id), e.clientY)
      setPrevia({ id: fila.id, indice })
    }
    const terminar = (e: globalThis.PointerEvent) => {
      control.abort()
      if (e.type === 'pointercancel') setPrevia(null)
      else void soltar(fila, indice)
    }
    window.addEventListener('pointermove', mover, { signal })
    window.addEventListener('pointerup', terminar, { signal })
    window.addEventListener('pointercancel', terminar, { signal })
  }

  const teclear = (fila: T) => (ev: KeyboardEvent<HTMLElement>) => {
    const paso = { ArrowUp: -1, ArrowDown: 1 }[ev.key]
    if (!paso) return
    ev.preventDefault()
    const indice = filas.indexOf(fila) + paso
    if (ocupado.current || indice < 0 || indice >= filas.length) return
    const asa = ev.currentTarget
    // Al reordenar, el navegador puede soltar el foco: se devuelve para seguir con las flechas.
    void soltar(fila, indice).then(() => asa.focus())
    requestAnimationFrame(() => asa.focus())
  }

  return {
    visibles: previa ? colocar(filas, previa.id, previa.indice) : filas,
    arrastrada: previa?.id,
    nodo: (id: string) => (nodo: HTMLElement | null) => {
      if (nodo) nodos.current.set(id, nodo)
      else nodos.current.delete(id)
    },
    asa: (fila: T) => ({ onPointerDown: empezar(fila), onKeyDown: teclear(fila) }),
  }
}

export type Arrastre<T extends { id: string }> = ReturnType<typeof useArrastre<T>>
