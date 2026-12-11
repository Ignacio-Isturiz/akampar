import { useCallback, useEffect, useState } from 'react'
import { Aviso, Consulta, Dialogo } from '../components/Base'
import { EdicionPublicacion } from '../components/EdicionPublicacion'
import { Encabezado } from '../components/Encabezado'
import { IconoCapas } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { BotonesDecision, Confirmacion, VistaPublicacion, type Accion } from '../components/VistaPublicacion'
import { mensajeDe } from '../lib/api'
import * as api from '../lib/publicaciones'
import { verPublicacion, type Pendiente } from '../lib/revision'

const FILTROS: [api.Filtro, string][] = [
  ['todas', 'Todas'],
  ['revision', 'En revisión'],
  ['activa', 'Activas'],
  ['oculta', 'Ocultas'],
  ['pausada', 'Pausadas'],
  ['vendida', 'Vendidas'],
  ['rechazada', 'Rechazadas'],
]
const PAUSA_BUSQUEDA = 300

function usePublicaciones(q: string, situacion: api.Filtro, pagina: number) {
  const [datos, setDatos] = useState<api.Pagina<api.Publicacion> | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vigente = true
    const espera = setTimeout(async () => {
      try {
        const respuesta = await api.listarPublicaciones(q.trim(), situacion, pagina)
        if (vigente) {
          setDatos(respuesta)
          setError('')
        }
      } catch (e) {
        if (vigente) setError(mensajeDe(e))
      }
    }, PAUSA_BUSQUEDA)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [q, situacion, pagina, version])
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, recargar }
}

export function Publicaciones() {
  const [q, setQ] = useState('')
  const [situacion, setSituacion] = useState<api.Filtro>('todas')
  const [pagina, setPagina] = useState(1)
  const [elegida, setElegida] = useState<api.Publicacion | null>(null)
  const { datos, error, recargar } = usePublicaciones(q, situacion, pagina)

  const filtrar = (cambio: () => void) => {
    cambio()
    setPagina(1)
  }

  return (
    <>
      <Encabezado icono={<IconoCapas />} titulo="Publicaciones" nota={datos ? `${datos.total} con este filtro` : 'Cargando…'} />

      <div className="filtros">
        <label className="campo campo--buscar">
          <span className="sr-only">Buscar por título</span>
          <input type="search" placeholder="Buscar por título" maxLength={100} value={q} onChange={(e) => filtrar(() => setQ(e.target.value))} />
        </label>
        <fieldset className="fichas" aria-label="Situación">
          {FILTROS.map(([valor, nombre]) => (
            <button key={valor} type="button" className="ficha" aria-pressed={situacion === valor} onClick={() => filtrar(() => setSituacion(valor))}>
              {nombre}
            </button>
          ))}
        </fieldset>
      </div>

      <Aviso>{error}</Aviso>
      {datos && <Lista items={datos.items} onElegir={setElegida} />}
      {datos && <Paginacion pagina={pagina} total={api.totalPaginas(datos)} onCambio={setPagina} />}
      {elegida && <Moderacion publicacion={elegida} onCerrar={() => setElegida(null)} onCambio={recargar} />}
    </>
  )
}

function Lista({ items, onElegir }: Readonly<{ items: api.Publicacion[]; onElegir: (p: api.Publicacion) => void }>) {
  if (!items.length) return <p className="tarjeta vacio">No hay publicaciones con ese filtro.</p>
  return (
    <ul className="tarjeta filas">
      {items.map((p) => (
        <li key={p.id}>
          <button type="button" className="fila fila--usuario" onClick={() => onElegir(p)}>
            {p.foto ? <img className="avatar" src={p.foto} alt="" loading="lazy" /> : <span className="avatar" aria-hidden />}
            <span className="fila__principal">
              <strong>{p.titulo}</strong>
              <span className="nota">
                {api.formatoPrecio(p.precio)} · {p.vendedor.nombre} · {p.ciudad}
              </span>
            </span>
            <span className="nota fila__fecha">{api.cuando(p.creadaEn)}</span>
            {p.reportes > 0 && (
              <span className="marca marca--alerta">
                {p.reportes} {p.reportes === 1 ? 'reporte' : 'reportes'}
              </span>
            )}
            <span className={p.situacion === 'oculta' || p.situacion === 'rechazada' ? 'marca marca--alerta' : 'marca'}>
              {api.SITUACIONES[p.situacion]}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

type Props = { publicacion: api.Publicacion; onCerrar: () => void; onCambio: () => void }

function Eliminacion({ publicacion: p, onCerrar, onCambio }: Readonly<Props>) {
  const eliminar = async () => {
    await api.eliminarPublicacion(p.id)
    onCambio()
  }
  return (
    <Dialogo titulo="Eliminar publicación" accion="Eliminar para siempre" peligro onCerrar={onCerrar} onGuardar={eliminar}>
      <p>
        Vas a eliminar <strong>{p.titulo}</strong> de {p.vendedor.nombre}.
      </p>
      <p className="nota">
        Se borran la publicación, sus fotos y sus reportes. No se puede deshacer. Si solo quieres que no se vea, usa
        «Ocultar publicación».
      </p>
    </Dialogo>
  )
}

/** Lo que está en revisión se aprueba o se rechaza y lo rechazado no vuelve: no se oculta ni se muestra. */
const SIN_OCULTAR: Partial<Record<api.Situacion, string>> = {
  revision: 'Nadie la ve todavía. Mírala y apruébala o recházala.',
  rechazada: 'Se rechazó en la revisión: nadie la ve y el vendedor no puede reenviarla.',
}

function useVista(id: string) {
  const [vista, setVista] = useState<Pendiente | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    verPublicacion(id).then(
      (respuesta) => vigente && setVista(respuesta),
      (e) => vigente && setError(mensajeDe(e)),
    )
    return () => {
      vigente = false
    }
  }, [id])
  return { vista, error }
}

function Moderacion({ publicacion: p, onCerrar, onCambio }: Readonly<Props>) {
  const [paso, setPaso] = useState<'menu' | 'ver' | 'editar' | 'eliminar' | Accion>('menu')
  const { vista, error } = useVista(p.id)
  const [motivo, setMotivo] = useState('')
  const oculta = p.situacion === 'oculta'
  const guardar = async () => {
    await (oculta ? api.mostrar(p.id) : api.ocultar(p.id, motivo))
    onCambio()
  }
  if (paso === 'editar') return <EdicionPublicacion id={p.id} onCerrar={onCerrar} onCambio={onCambio} />
  if (paso === 'eliminar') return <Eliminacion publicacion={p} onCerrar={onCerrar} onCambio={onCambio} />
  const decidir = p.situacion === 'revision' && <BotonesDecision ocupado={!vista} onDecidir={setPaso} />
  if ((paso === 'aprobar' || paso === 'rechazar') && vista) {
    const terminar = () => {
      onCambio()
      onCerrar()
    }
    return <Confirmacion publicacion={vista} accion={paso} onCerrar={terminar} />
  }
  if (paso === 'ver') {
    return (
      <Consulta titulo={p.titulo} onCerrar={onCerrar}>
        <Aviso>{error}</Aviso>
        {vista ? <VistaPublicacion p={vista} /> : !error && <p className="nota">Cargando…</p>}
        {decidir}
      </Consulta>
    )
  }
  const otras = (
    <>
      <button type="button" className="enlace" onClick={() => setPaso('ver')}>
        Ver publicación
      </button>
      <button type="button" className="enlace" onClick={() => setPaso('editar')}>
        Editar publicación
      </button>
      <button type="button" className="enlace enlace--peligro" onClick={() => setPaso('eliminar')}>
        Eliminar publicación
      </button>
    </>
  )
  const bloqueo = SIN_OCULTAR[p.situacion]
  if (bloqueo) {
    return (
      <Consulta titulo={p.titulo} onCerrar={onCerrar}>
        <p className="nota">{bloqueo}</p>
        <Aviso>{error}</Aviso>
        {otras}
        {decidir}
      </Consulta>
    )
  }
  return (
    <Dialogo titulo={p.titulo} accion={oculta ? 'Volver a mostrar' : 'Ocultar publicación'} peligro={!oculta} onCerrar={onCerrar} onGuardar={guardar}>
      <dl className="datos">
        <div>
          <dt>Precio</dt>
          <dd>{api.formatoPrecio(p.precio)}</dd>
        </div>
        <div>
          <dt>Vendedor</dt>
          <dd>{p.vendedor.nombre}</dd>
        </div>
        <div>
          <dt>Ciudad</dt>
          <dd>{p.ciudad}</dd>
        </div>
        <div>
          <dt>Reportes</dt>
          <dd>{p.reportes}</dd>
        </div>
        <div>
          <dt>Situación</dt>
          <dd>{api.SITUACIONES[p.situacion]}</dd>
        </div>
      </dl>
      <p className="nota">
        {oculta
          ? 'Hoy nadie la ve. Al mostrarla vuelve a aparecer en las búsquedas.'
          : 'Deja de verse en las búsquedas y el vendedor la sigue viendo en su perfil. Queda registrado quién la ocultó.'}
      </p>
      {!oculta && (
        <label className="campo">
          Por qué se oculta{' '}
          <span className="nota">{p.vendedor.nombre} lo verá en la app y le llegará por correo.</span>
          <textarea required minLength={3} maxLength={300} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      )}
      {otras}
    </Dialogo>
  )
}
