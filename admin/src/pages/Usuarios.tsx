import { useCallback, useEffect, useState } from 'react'
import { Aviso, Dialogo } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoPersonas } from '../components/Iconos'
import { mensajeDe } from '../lib/api'
import * as api from '../lib/usuarios'

const ESTADOS: [api.Estado, string][] = [
  ['todos', 'Todos'],
  ['activos', 'Activos'],
  ['suspendidos', 'Suspendidos'],
]
const PROVEEDORES = { correo: 'Correo', google: 'Google', apple: 'Apple' }
const PAUSA_BUSQUEDA = 300

/** Página de resultados para el filtro actual; descarta respuestas que lleguen tarde. */
function useUsuarios(q: string, estado: api.Estado, pagina: number) {
  const [datos, setDatos] = useState<api.Pagina | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vigente = true
    const espera = setTimeout(async () => {
      try {
        const respuesta = await api.listarUsuarios(q.trim(), estado, pagina)
        if (vigente) setDatos(respuesta)
        if (vigente) setError('')
      } catch (e) {
        if (vigente) setError(mensajeDe(e))
      }
    }, PAUSA_BUSQUEDA)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [q, estado, pagina, version])
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, recargar }
}

export function Usuarios() {
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState<api.Estado>('todos')
  const [pagina, setPagina] = useState(1)
  const [elegido, setElegido] = useState<api.Usuario | null>(null)
  const { datos, error, recargar } = useUsuarios(q, estado, pagina)

  const filtrar = (cambio: () => void) => {
    cambio()
    setPagina(1)
  }

  return (
    <>
      <Encabezado
        icono={<IconoPersonas />}
        titulo="Usuarios"
        nota={datos ? `${datos.total} en total con este filtro` : 'Cargando…'}
      />

      <div className="filtros">
        <label className="campo campo--buscar">
          <span className="sr-only">Buscar por nombre, correo o celular</span>
          <input
            type="search"
            placeholder="Buscar por nombre, correo o celular"
            maxLength={100}
            value={q}
            onChange={(e) => filtrar(() => setQ(e.target.value))}
          />
        </label>
        <div className="fichas" role="group" aria-label="Estado">
          {ESTADOS.map(([valor, nombre]) => (
            <button
              key={valor}
              type="button"
              className="ficha"
              aria-pressed={estado === valor}
              onClick={() => filtrar(() => setEstado(valor))}
            >
              {nombre}
            </button>
          ))}
        </div>
      </div>

      <Aviso>{error}</Aviso>
      {datos && <Lista usuarios={datos.items} onElegir={setElegido} />}
      {datos && <Paginacion pagina={pagina} total={api.totalPaginas(datos)} onCambio={setPagina} />}
      {elegido && <Detalle usuario={elegido} onCerrar={() => setElegido(null)} onCambio={recargar} />}
    </>
  )
}

function Estado({ usuario }: { usuario: api.Usuario }) {
  if (usuario.suspendidoEn) return <span className="marca marca--alerta">Suspendido</span>
  return <span className="marca">{usuario.esAdmin ? 'Administrador' : 'Activo'}</span>
}

function Lista({ usuarios, onElegir }: { usuarios: api.Usuario[]; onElegir: (u: api.Usuario) => void }) {
  if (!usuarios.length) return <p className="tarjeta vacio">No hay usuarios con ese filtro.</p>
  return (
    <ul className="tarjeta filas">
      {usuarios.map((u) => (
        <li key={u.id}>
          <button type="button" className="fila fila--usuario" onClick={() => onElegir(u)}>
            <span className="avatar" aria-hidden>
              {u.nombre.charAt(0).toUpperCase()}
            </span>
            <span className="fila__principal">
              <strong>{u.nombre}</strong>
              <span className="nota">{u.correo}</span>
            </span>
            <span className="nota fila__fecha">Desde {api.formatoFecha(u.creadoEn)}</span>
            <Estado usuario={u} />
          </button>
        </li>
      ))}
    </ul>
  )
}

function Paginacion({ pagina, total, onCambio }: { pagina: number; total: number; onCambio: (p: number) => void }) {
  if (total <= 1 && pagina === 1) return null
  return (
    <nav className="paginas" aria-label="Páginas">
      <button type="button" className="btn btn--contorno" disabled={pagina <= 1} onClick={() => onCambio(pagina - 1)}>
        Anterior
      </button>
      <span>
        Página {pagina} de {total}
      </span>
      <button type="button" className="btn btn--contorno" disabled={pagina >= total} onClick={() => onCambio(pagina + 1)}>
        Siguiente
      </button>
    </nav>
  )
}

function Datos({ usuario }: { usuario: api.Usuario }) {
  const filas = [
    ['Correo', usuario.correo],
    ['Celular', usuario.telefono ?? 'Sin registrar'],
    ['Ingresa con', PROVEEDORES[usuario.proveedor]],
    ['Registro', api.formatoFecha(usuario.creadoEn)],
    ['Aceptó términos', api.formatoFecha(usuario.aceptoTerminosEn)],
  ]
  if (usuario.suspendidoEn) {
    filas.push(['Suspendido', `${api.formatoFecha(usuario.suspendidoEn)}: ${usuario.motivoSuspension}`])
  }
  return (
    <dl className="datos">
      {filas.map(([nombre, valor]) => (
        <div key={nombre}>
          <dt>{nombre}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

type DetalleProps = { usuario: api.Usuario; onCerrar: () => void; onCambio: () => void }

function Eliminacion({ usuario, onCerrar, onCambio }: DetalleProps) {
  const eliminar = async () => {
    await api.eliminarUsuario(usuario.id)
    onCambio()
  }
  return (
    <Dialogo titulo="Eliminar cuenta" accion="Eliminar para siempre" peligro onCerrar={onCerrar} onGuardar={eliminar}>
      <p>
        Vas a eliminar la cuenta de <strong>{usuario.nombre}</strong> ({usuario.correo}).
      </p>
      <p className="nota">
        Se borran la cuenta y sus datos, y se cierra su sesión. No se puede deshacer. Si solo quieres bloquearla, usa
        «Suspender».
      </p>
    </Dialogo>
  )
}

function Detalle({ usuario, onCerrar, onCambio }: DetalleProps) {
  const [eliminando, setEliminando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const suspendido = Boolean(usuario.suspendidoEn)
  const guardar = async () => {
    if (!usuario.esAdmin) {
      await (suspendido ? api.reactivar(usuario.id) : api.suspender(usuario.id, motivo.trim()))
      onCambio()
    }
  }
  const accion = usuario.esAdmin ? 'Listo' : suspendido ? 'Reactivar cuenta' : 'Suspender cuenta'
  if (eliminando) return <Eliminacion usuario={usuario} onCerrar={onCerrar} onCambio={onCambio} />
  return (
    <Dialogo titulo={usuario.nombre} accion={accion} peligro={!suspendido && !usuario.esAdmin} onCerrar={onCerrar} onGuardar={guardar}>
      <Datos usuario={usuario} />
      {!suspendido && !usuario.esAdmin && (
        <label className="campo">
          Motivo de la suspensión
          <textarea
            required
            minLength={3}
            maxLength={300}
            rows={3}
            placeholder="Ej.: Publicó varias veces artículos prohibidos"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <span className="nota">Al suspender se cierran todas sus sesiones y no podrá volver a entrar.</span>
        </label>
      )}
      {!usuario.esAdmin && (
        <button type="button" className="enlace enlace--peligro" onClick={() => setEliminando(true)}>
          Eliminar cuenta
        </button>
      )}
    </Dialogo>
  )
}
