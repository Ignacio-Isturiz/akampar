import { useEffect, useState } from 'react'
import { Aviso } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoPersonas } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { mensajeDe } from '../lib/api'
import * as api from '../lib/publicaciones'

const REGISTROS: [api.Registro, string][] = [
  ['actividad', 'Usuarios'],
  ['auditoria', 'Equipo'],
]

function useMovimientos(registro: api.Registro, pagina: number) {
  const [datos, setDatos] = useState<api.Pagina<api.Movimiento> | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    api.listarMovimientos(registro, pagina).then(
      (r) => {
        if (vigente) {
          setDatos(r)
          setError('')
        }
      },
      (e: unknown) => vigente && setError(mensajeDe(e)),
    )
    return () => {
      vigente = false
    }
  }, [registro, pagina])
  return { datos, error }
}

export function Actividad() {
  const [registro, setRegistro] = useState<api.Registro>('actividad')
  const [pagina, setPagina] = useState(1)
  const { datos, error } = useMovimientos(registro, pagina)
  return (
    <>
      <Encabezado icono={<IconoPersonas />} titulo="Actividad" nota="Lo que hicieron los usuarios y el equipo, lo más reciente primero" />
      <div className="filtros">
        <div className="fichas" role="group" aria-label="Registro">
          {REGISTROS.map(([valor, nombre]) => (
            <button
              key={valor}
              type="button"
              className="ficha"
              aria-pressed={registro === valor}
              onClick={() => {
                setRegistro(valor)
                setPagina(1)
              }}
            >
              {nombre}
            </button>
          ))}
        </div>
      </div>
      <Aviso>{error}</Aviso>
      {datos && (
        <ul className="tarjeta filas">
          {datos.items.length === 0 && <li className="vacio">Aún no hay movimientos.</li>}
          {datos.items.map((m) => (
            <li key={m.id} className="fila fila--usuario">
              <span className="fila__principal">
                <strong>{m.usuario ?? 'Usuario eliminado'}</strong>
                <span className="nota">{api.describir(m)}</span>
              </span>
              <span className="nota fila__fecha">{api.cuando(m.creadaEn)}</span>
            </li>
          ))}
        </ul>
      )}
      {datos && <Paginacion pagina={pagina} total={api.totalPaginas(datos)} onCambio={setPagina} />}
    </>
  )
}
