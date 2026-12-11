import { useEffect, useId, useState } from 'react'
import { CORREO_SOPORTE } from '../lib/legal'
import { escucharSuspension, type Suspension } from '../lib/suspension'
import { HojaModal } from './HojaModal'
import { IconAlert } from './Icons'

type Props = {
  titulo: string
  /** Qué pasó y qué significa para la persona. */
  texto: string
  motivo: string | null
  soporte?: string
  alCerrar: () => void
}

/**
 * Explica una sanción del equipo (publicación oculta, cuenta suspendida): qué pasó, el motivo que
 * escribió el equipo y a dónde escribir si es un error. Es un `alertdialog`: hay que leerlo y cerrarlo.
 */
export function AvisoSancion({ titulo, texto, motivo, soporte = CORREO_SOPORTE, alCerrar }: Readonly<Props>) {
  const id = useId()
  return (
    <HojaModal tituloId={`${id}-titulo`} descripcionId={`${id}-texto`} alCerrar={alCerrar} rol="alertdialog">
      <div className="aviso-sancion">
        <span className="aviso-sancion__icono" aria-hidden>
          <IconAlert />
        </span>
        <h2 id={`${id}-titulo`}>{titulo}</h2>
        <p id={`${id}-texto`}>{texto}</p>
        <div className="aviso-sancion__motivo">
          <b>Motivo</b>
          <p>{motivo ?? 'El equipo no dejó un motivo. Escríbenos y te contamos.'}</p>
        </div>
        <p className="aviso-sancion__ayuda">
          Si crees que es un error, escríbenos a <a href={`mailto:${soporte}`}>{soporte}</a> y lo revisamos.
        </p>
        <button type="button" className="btn" data-foco onClick={alCerrar}>
          Entendido
        </button>
      </div>
    </HojaModal>
  )
}

/**
 * Aviso global de cuenta suspendida: aparece al intentar ingresar o cuando el servidor cierra la
 * sesión por una suspensión (`lib/suspension`). Se monta una vez, fuera de las rutas.
 */
export function AvisoSuspension() {
  const [suspension, setSuspension] = useState<Suspension | null>(null)
  useEffect(() => escucharSuspension(setSuspension), [])
  if (!suspension) return null
  return (
    <AvisoSancion
      titulo="Tu cuenta está suspendida"
      texto="El equipo de Akampar suspendió tu cuenta: no puedes ingresar y tus publicaciones no se muestran."
      motivo={suspension.motivo}
      soporte={suspension.soporte}
      alCerrar={() => setSuspension(null)}
    />
  )
}
