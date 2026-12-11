import { Animado } from './Animado'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { compartir, enlacePublicacion } from '../lib/compartir'
import { cambiarSituacion, eliminarPublicacion, mensajeDeError } from '../lib/publicaciones'
import { useAlternarFavorito } from '../hooks/useAlternarFavorito'
import { IconChat, IconDots, IconHeart, IconPause, IconShare } from './Icons'

type Props = { id: string; titulo: string; negociable: boolean; reservada: boolean }

const AVISO_COMPARTIR = { copiado: 'Enlace copiado', fallo: 'No pudimos compartir el enlace' } as const

/**
 * Lo que puede hacer quien mira una publicación ajena. En el teléfono los dos botones principales
 * quedan fijos abajo; Guardar y Compartir siguen en la tarjeta.
 */
export function AccionesComprador({ id, titulo, negociable, reservada }: Readonly<Props>) {
  const favorito = useAlternarFavorito(id)
  const [aviso, setAviso] = useState('')

  // El aviso se borra a los 3 s: así, si se vuelve a copiar, el lector de pantalla lo anuncia otra vez.
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 3000)
    return () => clearTimeout(t)
  }, [aviso])

  const alCompartir = async () => {
    const r = await compartir(titulo, enlacePublicacion(id))
    setAviso(r === 'copiado' || r === 'fallo' ? AVISO_COMPARTIR[r] : '')
  }

  return (
    <section className="detalle__tarjeta detalle__gestion" aria-label="Acciones">
      <div className="detalle__botones">
        <Link to={`/chat/nuevo/${id}`} className="btn">
          <IconChat />
          Contactar vendedor
        </Link>
        {negociable && !reservada && (
          <Link to={`/publicacion/${id}/oferta`} className="btn btn--contorno">
            Hacer una oferta
          </Link>
        )}
      </div>
      {reservada && <p className="detalle__reservada">Reservado: hay un acuerdo en curso. Puedes escribir, pero no ofertar.</p>}
      <div className="detalle__secundarias">
        <button type="button" className="detalle__enlace" aria-pressed={favorito.activo} onClick={favorito.onClick}>
          <IconHeart />
          {favorito.activo ? 'Guardado' : 'Guardar'}
        </button>
        <button type="button" className="detalle__enlace" onClick={() => void alCompartir()}>
          <IconShare />
          Compartir
        </button>
      </div>
      <p className="detalle__aviso">
        <output>
          {aviso}
        </output>
      </p>
    </section>
  )
}

type Confirmar = 'vendida' | 'eliminar' | null

const CONFIRMACION = {
  vendida: { texto: 'Dejará de aparecer en Akampar y no podrás reactivarla.', boton: 'Sí, se vendió' },
  eliminar: { texto: 'Se borrará con sus fotos. No se puede deshacer.', boton: 'Sí, eliminar' },
} as const

/** Lo que puede hacer el dueño: editar, marcar vendida, pausar y, en «Más», eliminar. */
export function AccionesPropietario({ id }: Readonly<Pick<Props, 'id'>>) {
  const navigate = useNavigate()
  const [confirmar, setConfirmar] = useState<Confirmar>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [menu, setMenu] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)

  // El menú «Más» se cierra al tocar fuera o con Escape.
  useEffect(() => {
    if (!menu) return
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setMenu(false)
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      boton.current?.focus()
    }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [menu])

  // Pausada, vendida o eliminada ya no tiene detalle público: se vuelve a «Mis publicaciones».
  const ejecutar = async (accion: () => Promise<void>) => {
    setOcupado(true)
    setError('')
    try {
      await accion()
      void navigate('/perfil', { replace: true })
    } catch (error_) {
      setError(mensajeDeError(error_))
      setOcupado(false)
    }
  }

  const confirmado = () =>
    void ejecutar(() => (confirmar === 'eliminar' ? eliminarPublicacion(id) : cambiarSituacion(id, 'vendida')))

  return (
    <section className="detalle__tarjeta detalle__gestion detalle__gestion--propia" aria-labelledby="gestion-t">
      <h2 id="gestion-t" className="detalle__rotulo">
        Gestiona tu publicación
      </h2>
      {confirmar ? (
        <fieldset className="detalle__botones detalle__botones--confirmar" aria-label="Confirmar">
          <p>{CONFIRMACION[confirmar].texto}</p>
          <button type="button" className="btn btn--fogata" disabled={ocupado} onClick={confirmado}>
            <Animado>{ocupado ? 'Un momento…' : CONFIRMACION[confirmar].boton}</Animado>
          </button>
          <button type="button" className="btn btn--contorno" disabled={ocupado} onClick={() => setConfirmar(null)}>
            Cancelar
          </button>
        </fieldset>
      ) : (
        <div className="detalle__botones">
          <Link to={`/publicacion/${id}/editar`} state={{ desdeDetalle: true }} className="btn">
            Editar publicación
          </Link>
          <button type="button" className="btn btn--contorno" onClick={() => setConfirmar('vendida')}>
            Marcar como vendido
          </button>
        </div>
      )}
      <div className="detalle__secundarias">
        <button type="button" className="detalle__enlace" disabled={ocupado} onClick={() => void ejecutar(() => cambiarSituacion(id, 'pausada'))}>
          <IconPause />
          Pausar
        </button>
        <div className="detalle__menu" ref={caja}>
          <button
            ref={boton}
            type="button"
            className="detalle__enlace"
            aria-expanded={menu}
            aria-controls="mas-opciones"
            onClick={() => setMenu(!menu)}
          >
            <IconDots />
            Más
          </button>
          {menu && (
            <ul id="mas-opciones" className="detalle__opciones">
              <li>
                <Link to="/perfil">
                  Ver mis publicaciones
                </Link>
              </li>
              <li>
                <button
                  type="button"
                 
                  className="detalle__peligro"
                  onClick={() => {
                    setMenu(false)
                    setConfirmar('eliminar')
                  }}
                >
                  Eliminar publicación
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>
      {error && (
        <p className="detalle__aviso detalle__aviso--error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
