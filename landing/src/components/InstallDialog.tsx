import { useEffect, useRef, useState } from 'react'
import { APP_URL } from '../config'
import { IconClose } from './Icons'

type Plataforma = 'ios' | 'android' | 'escritorio'

const detectar = (): Plataforma => {
  const ua = navigator.userAgent
  // iPadOS se presenta como Mac con pantalla táctil
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'escritorio'
}

const PASOS: Record<Plataforma, { titulo: string; pasos: string[] }> = {
  ios: {
    titulo: 'En iPhone o iPad',
    pasos: [
      'Abre Akampar web en Safari con el botón de abajo.',
      'Toca el botón Compartir (el cuadrado con la flecha hacia arriba).',
      'Elige «Añadir a pantalla de inicio» y confirma con «Añadir».',
    ],
  },
  android: {
    titulo: 'En Android',
    pasos: [
      'Abre Akampar web en Chrome con el botón de abajo.',
      'Toca «Instalar» cuando aparezca el aviso, o abre el menú ⋮ y elige «Instalar app».',
      'Akampar quedará en tu pantalla de inicio como cualquier app.',
    ],
  },
  escritorio: {
    titulo: 'En tu computador',
    pasos: [
      'Abre Akampar web en Chrome o Edge con el botón de abajo.',
      'Haz clic en el ícono de instalar al final de la barra de direcciones.',
      'Akampar se abrirá en su propia ventana, como una app.',
    ],
  },
}

type Props = { abierto: boolean; onCerrar: () => void }

/** Explica cómo instalar la app web (PWA) según el dispositivo y lleva a la app. */
export function InstallDialog({ abierto, onCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [plataforma, setPlataforma] = useState<Plataforma>('android')

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) {
      setPlataforma(detectar())
      d.showModal()
    } else if (!abierto && d.open) {
      d.close()
    }
  }, [abierto])

  const { titulo, pasos } = PASOS[plataforma]

  return (
    <dialog
      ref={ref}
      className="instalar"
      aria-labelledby="instalar-titulo"
      onClose={onCerrar}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}
    >
      <div className="instalar__caja">
        <button type="button" className="instalar__cerrar" aria-label="Cerrar" onClick={onCerrar}>
          <IconClose />
        </button>
        <h2 id="instalar-titulo">Instala Akampar como app</h2>
        <p className="instalar__intro">
          Mientras llegamos a las tiendas, puedes instalar la app web: ocupa poco espacio, abre desde tu pantalla de
          inicio y funciona igual.
        </p>

        <div className="instalar__plataformas" role="group" aria-label="Elige tu dispositivo">
          {(Object.keys(PASOS) as Plataforma[]).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={plataforma === p}
              className="instalar__plataforma"
              onClick={() => setPlataforma(p)}
            >
              {p === 'ios' ? 'iPhone' : p === 'android' ? 'Android' : 'Computador'}
            </button>
          ))}
        </div>

        <h3>{titulo}</h3>
        <ol className="instalar__pasos">
          {pasos.map((paso) => (
            <li key={paso}>{paso}</li>
          ))}
        </ol>

        <a className="btn btn--bosque instalar__abrir" href={`${APP_URL}/?instalar=1`}>
          Abrir Akampar web
        </a>
      </div>
    </dialog>
  )
}
