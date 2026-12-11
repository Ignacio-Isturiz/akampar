import { useEffect, useState } from 'react'
import { activarPush, desactivarPush, estadoPush, motivoDeFalloPush, type EstadoPush } from '../lib/push'
import { useSesion } from '../lib/sesion'
import { IconBell } from './Icons'

/**
 * Ofrece las notificaciones push explicando para qué sirven antes de pedir el permiso. No muestra
 * nada si el navegador (o la app de las tiendas) no las admite o el servidor no las tiene.
 */
export function ActivarAvisos() {
  const id = useSesion().usuario?.id
  const [estado, setEstado] = useState<EstadoPush | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState('')

  useEffect(() => {
    if (!id) return undefined
    let vigente = true
    estadoPush(id).then(
      (e) => vigente && setEstado(e),
      () => {},
    )
    return () => {
      vigente = false
    }
  }, [id])

  if (!id || !estado || estado === 'no-disponible') return null

  const cambiar = (accion: (usuarioId: string) => Promise<EstadoPush>) => {
    setOcupado(true)
    setFallo('')
    accion(id)
      .then(setEstado, (e: unknown) => {
        console.warn('Notificaciones push:', e) // la causa exacta, para quien depure
        setFallo(motivoDeFalloPush(e))
      })
      .finally(() => setOcupado(false))
  }

  if (estado === 'bloqueado') {
    return (
      <p className="activar-avisos__nota">
        Las notificaciones de Akampar están bloqueadas en este navegador. Actívalas en los permisos del sitio.
      </p>
    )
  }

  const activo = estado === 'activo'
  return (
    <div className="activar-avisos">
      <span className="activar-avisos__icono" aria-hidden>
        <IconBell />
      </span>
      <p>
        <strong>{activo ? 'Notificaciones activadas' : 'Entérate al instante'}</strong>
        <span>
          {activo
            ? 'Este dispositivo te avisa cuando revisemos tus publicaciones.'
            : 'Te avisamos en este dispositivo cuando aprobemos o rechacemos tu publicación.'}
        </span>
      </p>
      <button
        type="button"
        className={activo ? 'btn btn--contorno' : 'btn'}
        disabled={ocupado}
        onClick={() => cambiar(activo ? desactivarPush : activarPush)}
      >
        {activo ? 'Desactivar' : 'Activar notificaciones'}
      </button>
      {fallo && (
        <p className="activar-avisos__error" role="alert">
          {fallo}
        </p>
      )}
    </div>
  )
}
