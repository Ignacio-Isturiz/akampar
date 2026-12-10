import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EnlaceExterno } from '../../components/EnlaceExterno'
import { IconArrowLeft } from '../../components/Icons'
import { ChipZona } from '../../components/ubicacion/ChipZona'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { URL_PRIVACIDAD } from '../../lib/legal'
import { comoActivarUbicacion, permisoConcedido } from '../../lib/posicion'
import { borrarZona, useZona } from '../../lib/zona'

/** Ajustes › Ubicación y privacidad: qué se usa, quién lo ve y cómo borrarlo. */
export function Ubicacion() {
  useDocumentTitle('Ubicación y privacidad · Akampar')
  const { propia } = useZona()
  const [permiso, setPermiso] = useState<boolean | null>(null)

  useEffect(() => {
    let vigente = true
    void permisoConcedido().then((p) => vigente && setPermiso(p))
    return () => {
      vigente = false
    }
  }, [])

  return (
    <section className="contenedor cuenta" aria-labelledby="ubicacion-titulo">
      <Link to="/perfil/ajustes" className="cuenta__volver">
        <IconArrowLeft /> Ajustes
      </Link>
      <div className="cuenta__tarjeta ubicacion-ajustes">
        <h1 id="ubicacion-titulo">Ubicación y privacidad</h1>

        <h2 className="cuenta__seccion">Permiso</h2>
        {permiso !== null && (
          <p>
            {permiso
              ? 'La app puede usar tu ubicación cuando la tienes abierta. Nunca en segundo plano.'
              : 'La app no tiene permiso para usar tu ubicación. Puedes elegir tu zona a mano.'}
          </p>
        )}
        <p className="detalle__nota">{comoActivarUbicacion().replace('Actívala', permiso ? 'La cambias' : 'La activas')}</p>

        <h2 className="cuenta__seccion">Tu zona de búsqueda</h2>
        <ChipZona />
        <p>Se guarda solo en este dispositivo.</p>
        <button type="button" className="btn btn--contorno" disabled={!propia} onClick={borrarZona}>
          Borrar mi zona
        </button>

        <h2 className="cuenta__seccion">Lo que publicas</h2>
        <p>
          Guardamos el punto exacto de cada artículo; las demás personas solo ven el barrio, una zona aproximada y la
          distancia. Al marcarlo vendido queda solo la zona, y al eliminarlo (o eliminar tu cuenta) se borra.
        </p>
        <EnlaceExterno href={URL_PRIVACIDAD}>Política de privacidad</EnlaceExterno>
      </div>
    </section>
  )
}
