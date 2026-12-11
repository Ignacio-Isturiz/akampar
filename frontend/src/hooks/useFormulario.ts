import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import { mensajeDeError } from '../lib/auth'

export type Errores<T> = Partial<Record<keyof T, string>>

/**
 * Estado y validación en línea de un formulario.
 * - Validación mientras se escribe: al hacer una pausa corta (PAUSA_MS) el campo se marca
 *   como tocado y su error aparece sin esperar a salir de él; desde ahí se actualiza con
 *   cada tecla. Al salir del campo (blur) o al enviar se muestra de inmediato.
 * - Al enviar con errores, el foco va al primer campo inválido.
 * - `validar` debe ser estable (defínela fuera del componente o con useCallback).
 */
const PAUSA_MS = 700

export function useFormulario<T extends Record<string, string | boolean>>(inicial: T, validar: (v: T) => Errores<T>) {
  const [valores, setValores] = useState(inicial)
  const [tocados, setTocados] = useState<Partial<Record<keyof T, boolean>>>({})
  const [intentoEnviar, setIntentoEnviar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)

  const errores = useMemo(() => validar(valores), [valores, validar])
  const valido = Object.values(errores).every((e) => !e)

  const visible = (campo: keyof T) => tocados[campo] || intentoEnviar

  const tocar = useCallback((campo: keyof T) => setTocados((t) => (t[campo] ? t : { ...t, [campo]: true })), [])

  // Un temporizador por campo: se reinicia con cada tecla y marca el campo al hacer pausa.
  const pausas = useRef(new Map<keyof T, ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const timers = pausas.current
    return () => timers.forEach(clearTimeout)
  }, [])

  return {
    valores,
    enviando,
    errorGeneral,
    setErrorGeneral,
    /** Error a mostrar en el campo (solo si ya se tocó o se intentó enviar). */
    error: (campo: keyof T) => (visible(campo) ? errores[campo] : undefined),
    /** El campo se tocó y ya está bien: muestra el check. */
    ok: (campo: keyof T) => Boolean(visible(campo) && !errores[campo] && valores[campo]),
    cambiar: <K extends keyof T>(campo: K, valor: T[K]) => {
      setValores((v) => ({ ...v, [campo]: valor }))
      setErrorGeneral(null)
      clearTimeout(pausas.current.get(campo))
      if (typeof valor === 'boolean') tocar(campo)
      else pausas.current.set(campo, setTimeout(() => tocar(campo), PAUSA_MS))
    },
    tocar,
    reiniciar: (nuevos: Partial<T> = {}) => {
      setValores({ ...inicial, ...nuevos })
      setTocados({})
      setIntentoEnviar(false)
    },
    /** Envuelve el submit: valida, enfoca el primer error y muestra el error del servidor. */
    enviar: (accion: (v: T) => Promise<void> | void) => async (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (enviando) return
      const form = e.currentTarget
      setIntentoEnviar(true)
      if (!valido) {
        requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
        return
      }
      setEnviando(true)
      setErrorGeneral(null)
      try {
        await accion(valores)
      } catch (err) {
        setErrorGeneral(mensajeDeError(err))
      } finally {
        setEnviando(false)
      }
    },
  }
}
