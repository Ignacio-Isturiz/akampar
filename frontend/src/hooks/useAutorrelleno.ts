import { useCallback, useEffect, useRef, useState } from 'react'
import { aplicarSugerencia, type Campos } from '../lib/autorrelleno'
import type { Categoria } from '../lib/catalogo'
import { guardarPermisoIA, leerPermisoIA, type PermisoIA } from '../lib/permisoIA'
import { autorrellenar, mensajeDeAutorrelleno } from '../lib/publicaciones'

export type CampoIA = 'titulo' | 'descripcion' | 'categoria'
export type EstadoIA = 'reposo' | 'trabajando' | 'listo' | 'error'

type Opciones = {
  /** Foto principal: la única que se analiza. */
  principal: File | undefined
  borrador: Campos
  categorias: Categoria[]
  cambiar: (parcial: Partial<Campos>) => void
}

/**
 * Autorrelleno con IA al subir la foto. Solo actúa si la persona dio su permiso; propone, nunca pisa lo ya
 * escrito, y recuerda qué campos son sugerencias para marcarlos hasta que la persona los edite.
 */
export function useAutorrelleno({ principal, borrador, categorias, cambiar }: Opciones) {
  const [permiso, setPermiso] = useState<PermisoIA>(leerPermisoIA)
  const [estado, setEstado] = useState<EstadoIA>('reposo')
  const [mensaje, setMensaje] = useState('')
  const [sugeridos, setSugeridos] = useState<ReadonlySet<CampoIA>>(new Set())
  const ultimo = useRef({ borrador, categorias, cambiar })
  const analizada = useRef<File | undefined>(undefined)
  const enCurso = useRef(false)

  useEffect(() => {
    ultimo.current = { borrador, categorias, cambiar }
  })

  const ejecutar = useCallback(async (foto: File) => {
    if (enCurso.current) return
    enCurso.current = true
    analizada.current = foto
    setEstado('trabajando')
    setMensaje('')
    try {
      const sugerencia = await autorrellenar([foto])
      const { borrador: actual, categorias: lista, cambiar: aplicar } = ultimo.current
      const { cambios, mensaje: texto } = aplicarSugerencia(actual, sugerencia, lista)
      aplicar(cambios)
      const nuevos: CampoIA[] = [
        ...(cambios.titulo ? (['titulo'] as const) : []),
        ...(cambios.descripcion ? (['descripcion'] as const) : []),
        ...(cambios.categoria ? (['categoria'] as const) : []),
      ]
      setSugeridos((antes) => new Set([...antes, ...nuevos]))
      setMensaje(texto)
      setEstado('listo')
    } catch (error_) {
      setMensaje(mensajeDeAutorrelleno(error_))
      setEstado('error')
    } finally {
      enCurso.current = false
    }
  }, [])

  // Al subir una foto principal nueva se analiza sola, siempre que ya haya permiso.
  useEffect(() => {
    if (permiso !== 'si' || !principal || analizada.current === principal || categorias.length === 0) return
    void ejecutar(principal)
  }, [permiso, principal, categorias.length, ejecutar])

  const decidir = useCallback((elegido: 'si' | 'no') => {
    guardarPermisoIA(elegido)
    setPermiso(elegido)
  }, [])

  const reintentar = useCallback(() => {
    if (principal) void ejecutar(principal)
  }, [principal, ejecutar])

  /** La persona editó estos campos: dejan de ser «sugeridos por IA». */
  const editados = useCallback((parcial: object) => {
    const claves = Object.keys(parcial)
    const campos = [claves.includes('titulo') && 'titulo', claves.includes('descripcion') && 'descripcion', (claves.includes('categoria') || claves.includes('subcategoria')) && 'categoria'].filter(Boolean)
    if (campos.length === 0) return
    setSugeridos((antes) => (campos.some((c) => antes.has(c as CampoIA)) ? new Set([...antes].filter((c) => !campos.includes(c))) : antes))
  }, [])

  return { permiso, estado, mensaje, sugeridos, decidir, reintentar, editados }
}

export type AutorrellenoIA = ReturnType<typeof useAutorrelleno>
