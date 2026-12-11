import { useEffect, useState } from 'react'
import { Aviso } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoPersonas } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { mensajeDe } from '../lib/api'
import { frase, hora, porDia } from '../lib/movimientos'
import * as api from '../lib/publicaciones'

const REGISTROS: [api.Registro, string][] = [
  ['auditoria', 'Equipo'],
  ['actividad', 'Usuarios de la app'],
]
const TEMAS: [api.Tema, string][] = [
  ['todo', 'Todo'],
  ['cuentas', 'Cuentas'],
  ['publicaciones', 'Publicaciones'],
  ['reportes', 'Reportes'],
  ['categorias', 'Categorías'],
  ['accesos', 'Accesos'],
]

function useMovimientos(registro: api.Registro, pagina: number, tema: api.Tema) {
  const [datos, setDatos] = useState<api.Pagina<api.Movimiento> | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    api.listarMovimientos(registro, pagina, tema).then(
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
  }, [registro, pagina, tema])
  return { datos, error }
}

type FichasProps<T extends string> = {
  nombre: string
  opciones: [T, string][]
  elegida: T
  onElegir: (valor: T) => void
}

function Fichas<T extends string>({ nombre, opciones, elegida, onElegir }: Readonly<FichasProps<T>>) {
  return (
    <fieldset className="fichas" aria-label={nombre}>
      {opciones.map(([valor, texto]) => (
        <button key={valor} type="button" className="ficha" aria-pressed={elegida === valor} onClick={() => onElegir(valor)}>
          {texto}
        </button>
      ))}
    </fieldset>
  )
}

function Movimiento({ movimiento }: Readonly<{ movimiento: api.Movimiento }>) {
  const { quien, hizo, sobre, tipo } = frase(movimiento)
  return (
    <li className="movimiento">
      <time className="nota" dateTime={movimiento.creadaEn}>
        {hora(movimiento.creadaEn)}
      </time>
      <p>
        <strong>{quien}</strong> {hizo} {sobre && <strong>{sobre}</strong>}
      </p>
      {tipo && <span className="marca">{tipo}</span>}
    </li>
  )
}

function Dias({ movimientos }: Readonly<{ movimientos: api.Movimiento[] }>) {
  if (!movimientos.length) return <p className="tarjeta vacio">Aún no hay movimientos aquí.</p>
  return porDia(movimientos).map(([nombre, items]) => (
    <section key={nombre} className="dia">
      <h2>{nombre}</h2>
      <ul className="tarjeta filas">
        {items.map((m) => (
          <Movimiento key={m.id} movimiento={m} />
        ))}
      </ul>
    </section>
  ))
}

export function Actividad() {
  const [registro, setRegistro] = useState<api.Registro>('auditoria')
  const [tema, setTema] = useState<api.Tema>('todo')
  const [pagina, setPagina] = useState(1)
  const equipo = registro === 'auditoria'
  const { datos, error } = useMovimientos(registro, pagina, equipo ? tema : 'todo')

  const filtrar = (cambio: () => void) => {
    cambio()
    setPagina(1)
  }

  return (
    <>
      <Encabezado
        icono={<IconoPersonas />}
        titulo="Actividad"
        nota={equipo ? 'Qué hizo el equipo en este panel' : 'Qué hicieron los usuarios con sus publicaciones'}
      />
      <div className="filtros">
        <Fichas nombre="Registro" opciones={REGISTROS} elegida={registro} onElegir={(v) => filtrar(() => setRegistro(v))} />
        {equipo && <Fichas nombre="Tema" opciones={TEMAS} elegida={tema} onElegir={(v) => filtrar(() => setTema(v))} />}
      </div>
      <Aviso>{error}</Aviso>
      {datos && <Dias movimientos={datos.items} />}
      {datos && <Paginacion pagina={pagina} total={api.totalPaginas(datos)} onCambio={setPagina} />}
    </>
  )
}
