import { useCallback, useEffect, useState } from 'react'
import { Aviso, Dialogo } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoPersonas } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { mensajeDe } from '../lib/api'
import * as api from '../lib/usuarios'

const ESTADOS: [api.Estado, string][] = [
  ['todos', 'Todos'],
  ['activos', 'Activos'],
  ['suspendidos', 'Suspendidos'],
]
const ROLES: [api.FiltroRol, string][] = [
  ['todos', 'Todos los roles'],
  ['usuario', 'Usuarios'],
  ['admin', 'Administradores'],
]
const PROVEEDORES = { correo: 'Correo', google: 'Google', apple: 'Apple' }
const PAUSA_BUSQUEDA = 300

/** Página de resultados para el filtro actual; descarta respuestas que lleguen tarde. */
function useUsuarios(q: string, estado: api.Estado, pagina: number, rol: api.FiltroRol) {
  const [datos, setDatos] = useState<api.Pagina | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vigente = true
    const espera = setTimeout(async () => {
      try {
        const respuesta = await api.listarUsuarios(q.trim(), estado, pagina, rol)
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
  }, [q, estado, pagina, rol, version])
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, recargar }
}

/** Lo que contestó la gente al abrir la app por primera vez. Sin respuestas (o sin conexión) no sale. */
function Origenes() {
  const [texto, setTexto] = useState('')
  useEffect(() => {
    api.contarOrigenes().then(
      (conteo) => setTexto(api.resumenOrigenes(conteo)),
      () => undefined,
    )
  }, [])
  if (!texto) return null
  return (
    <p className="nota">
      <strong>¿Dónde escucharon de Akampar?</strong> {texto}
    </p>
  )
}

export function Usuarios() {
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState<api.Estado>('todos')
  const [rol, setRol] = useState<api.FiltroRol>('todos')
  const [pagina, setPagina] = useState(1)
  const [elegido, setElegido] = useState<api.Usuario | null>(null)
  const { datos, error, recargar } = useUsuarios(q, estado, pagina, rol)
  const [creando, setCreando] = useState(false)
  const [invitado, setInvitado] = useState('')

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
      <Origenes />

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
        <fieldset className="fichas" aria-label="Estado">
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
        </fieldset>
        <fieldset className="fichas" aria-label="Rol">
          {ROLES.map(([valor, nombre]) => (
            <button
              key={valor}
              type="button"
              className="ficha"
              aria-pressed={rol === valor}
              onClick={() => filtrar(() => setRol(valor))}
            >
              {nombre}
            </button>
          ))}
        </fieldset>
      </div>

      <button type="button" className="btn" onClick={() => setCreando(true)}>
        Crear cuenta de soporte
      </button>
      {invitado && (
        <p className="nota">
          <output>
            Cuenta creada. Enviamos a {invitado} cómo crear su contraseña.
          </output>
        </p>
      )}
      {creando && (
        <NuevoSoporte
          onCerrar={() => setCreando(false)}
          onCreada={(correo) => {
            setInvitado(correo)
            recargar()
          }}
        />
      )}

      <Aviso>{error}</Aviso>
      {datos && <Lista usuarios={datos.items} onElegir={setElegido} />}
      {datos && <Paginacion pagina={pagina} total={api.totalPaginas(datos)} onCambio={setPagina} />}
      {elegido && <Detalle usuario={elegido} onCerrar={() => setElegido(null)} onCambio={recargar} />}
    </>
  )
}

function NuevoSoporte({ onCerrar, onCreada }: Readonly<{ onCerrar: () => void; onCreada: (correo: string) => void }>) {
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const guardar = async () => {
    const creada = await api.crearSoporte(nombre.trim(), correo.trim())
    onCreada(creada.correo)
  }
  return (
    <Dialogo titulo="Crear cuenta de soporte" accion="Crear cuenta" onCerrar={onCerrar} onGuardar={guardar}>
      <label className="campo">
        Nombre{' '}
        <input required minLength={2} maxLength={60} autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </label>
      <label className="campo">
        Correo{' '}
        <input type="email" required maxLength={254} autoComplete="off" value={correo} onChange={(e) => setCorreo(e.target.value)} />
      </label>
      <p className="nota">
        Tendrá rol de administrador: podrá hacer todo en este panel. Le llegará un correo para crear su contraseña.
      </p>
    </Dialogo>
  )
}

function Estado({ usuario }: Readonly<{ usuario: api.Usuario }>) {
  if (usuario.suspendidoEn) return <span className="marca marca--alerta">Suspendido</span>
  return <span className="marca">{usuario.rol === 'admin' ? api.ROLES.admin : 'Activo'}</span>
}

function Lista({ usuarios, onElegir }: Readonly<{ usuarios: api.Usuario[]; onElegir: (u: api.Usuario) => void }>) {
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

function Datos({ usuario }: Readonly<{ usuario: api.Usuario }>) {
  const filas = [
    ['Rol', api.ROLES[usuario.rol]],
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
      {usuario.foto && (
        <div>
          <dt>Foto de perfil</dt>
          <dd>
            <img className="datos__foto" src={usuario.foto} alt={`Foto de perfil de ${usuario.nombre}`} width={72} height={72} />
          </dd>
        </div>
      )}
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

function Eliminacion({ usuario, onCerrar, onCambio }: Readonly<DetalleProps>) {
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

function QuitarFoto({ usuario, onCerrar, onCambio }: Readonly<DetalleProps>) {
  const quitar = async () => {
    await api.quitarFoto(usuario.id)
    onCambio()
  }
  return (
    <Dialogo titulo="Quitar foto de perfil" accion="Quitar foto" peligro onCerrar={onCerrar} onGuardar={quitar}>
      {usuario.foto && <img className="datos__foto datos__foto--grande" src={usuario.foto} alt={`Foto de perfil de ${usuario.nombre}`} width={160} height={160} />}
      <p>
        Se borra la foto de <strong>{usuario.nombre}</strong> y en su lugar se verán sus iniciales.
      </p>
      <p className="nota">Úsalo si la foto es inapropiada. Queda en la auditoría; la persona puede subir otra.</p>
    </Dialogo>
  )
}

function CambioRol({ usuario, onCerrar, onCambio }: Readonly<DetalleProps>) {
  const nuevo: api.Rol = usuario.rol === 'admin' ? 'usuario' : 'admin'
  const guardar = async () => {
    await api.cambiarRol(usuario.id, nuevo)
    onCambio()
  }
  const accion = nuevo === 'admin' ? 'Nombrar administrador' : 'Quitar rol de administrador'
  return (
    <Dialogo titulo={accion} accion={accion} peligro={nuevo === 'admin'} onCerrar={onCerrar} onGuardar={guardar}>
      <p>
        <strong>{usuario.nombre}</strong> ({usuario.correo})
        {nuevo === 'admin' ? ' podrá entrar a este panel y hacer todo lo que tú haces.' : ' volverá a ser un usuario normal.'}
      </p>
      <p className="nota">
        {nuevo === 'admin'
          ? 'Entrará con su contraseña y un código enviado a su correo. Queda registrado quién lo nombró.'
          : 'Se cierran sus sesiones del panel al instante; su cuenta en la app sigue igual.'}
      </p>
    </Dialogo>
  )
}

function Detalle({ usuario, onCerrar, onCambio }: Readonly<DetalleProps>) {
  const [paso, setPaso] = useState<'ver' | 'eliminar' | 'rol' | 'foto'>('ver')
  const [motivo, setMotivo] = useState('')
  const suspendido = Boolean(usuario.suspendidoEn)
  const admin = usuario.rol === 'admin'
  const guardar = async () => {
    if (!admin) {
      await (suspendido ? api.reactivar(usuario.id) : api.suspender(usuario.id, motivo.trim()))
      onCambio()
    }
  }
  const cambioDeEstado = suspendido ? 'Reactivar cuenta' : 'Suspender cuenta'
  const accion = admin ? 'Listo' : cambioDeEstado
  if (paso === 'eliminar') return <Eliminacion usuario={usuario} onCerrar={onCerrar} onCambio={onCambio} />
  if (paso === 'rol') return <CambioRol usuario={usuario} onCerrar={onCerrar} onCambio={onCambio} />
  if (paso === 'foto') return <QuitarFoto usuario={usuario} onCerrar={onCerrar} onCambio={onCambio} />
  return (
    <Dialogo titulo={usuario.nombre} accion={accion} peligro={!suspendido && !admin} onCerrar={onCerrar} onGuardar={guardar}>
      <Datos usuario={usuario} />
      {!suspendido && !admin && (
        <label className="campo">
          Motivo de la suspensión{' '}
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
      {usuario.foto && (
        <button type="button" className="enlace enlace--peligro" onClick={() => setPaso('foto')}>
          Quitar foto de perfil
        </button>
      )}
      {!suspendido && (
        <button type="button" className="enlace" onClick={() => setPaso('rol')}>
          {admin ? 'Quitar rol de administrador' : 'Nombrar administrador'}
        </button>
      )}
      {!admin && (
        <button type="button" className="enlace enlace--peligro" onClick={() => setPaso('eliminar')}>
          Eliminar cuenta
        </button>
      )}
    </Dialogo>
  )
}
