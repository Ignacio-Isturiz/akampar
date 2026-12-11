import { useCallback, useEffect, useState } from 'react'
import { Aviso } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoCapas } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { BotonesDecision, Confirmacion, VistaPublicacion, type Accion } from '../components/VistaPublicacion'
import { mensajeDe } from '../lib/api'
import { cuando, totalPaginas, type Pagina } from '../lib/publicaciones'
import * as api from '../lib/revision'

function usePendientes(pagina: number) {
  const [datos, setDatos] = useState<Pagina<api.Pendiente> | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vigente = true
    api.listarPendientes(pagina).then(
      (respuesta) => {
        if (!vigente) return
        setDatos(respuesta)
        setError('')
      },
      (e) => vigente && setError(mensajeDe(e)),
    )
    return () => {
      vigente = false
    }
  }, [pagina, version])
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, recargar }
}

type Decision = { publicacion: api.Pendiente; accion: Accion }

/** La cola de publicaciones por aprobar, con todo lo necesario para decidir sin abrir otra pantalla. */
export function Revision() {
  const [pagina, setPagina] = useState(1)
  const [decision, setDecision] = useState<Decision | null>(null)
  const { datos, error, recargar } = usePendientes(pagina)
  const cerrar = () => {
    setDecision(null)
    // También si falló: la cola puede haber cambiado mientras se miraba.
    recargar()
  }

  return (
    <>
      <Encabezado icono={<IconoCapas />} titulo="Revisión" nota={datos ? `${datos.total} por revisar` : 'Cargando…'} />
      <Aviso>{error}</Aviso>
      {datos && !datos.items.length && <p className="tarjeta vacio">No hay publicaciones por revisar.</p>}
      {datos?.items.map((p) => (
        <Tarjeta key={p.id} p={p} onDecidir={(accion) => setDecision({ publicacion: p, accion })} />
      ))}
      {datos && <Paginacion pagina={pagina} total={totalPaginas(datos)} onCambio={setPagina} />}
      {decision && <Confirmacion {...decision} onCerrar={cerrar} />}
    </>
  )
}

function Tarjeta({ p, onDecidir }: Readonly<{ p: api.Pendiente; onDecidir: (accion: Accion) => void }>) {
  return (
    <article className="tarjeta revision" aria-label={p.titulo}>
      <header className="revision__cabeza">
        <h2>{p.titulo}</h2>
        <span className="marca">{p.esEdicion ? 'Cambios' : 'Nueva'}</span>
        <span className="nota">Enviada {cuando(p.enviadaEn)}</span>
      </header>
      <VistaPublicacion p={p} />
      <BotonesDecision onDecidir={onDecidir} />
    </article>
  )
}
