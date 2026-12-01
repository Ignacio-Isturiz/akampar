import { useRef, useState, type KeyboardEvent } from 'react'
import { APP_URL } from '../config'

const PASOS = {
  comprar: [
    { titulo: 'Busca cerca de ti', texto: 'Filtra por categoría, distancia, estado y precio.' },
    { titulo: 'Haz una oferta', texto: 'Propón tu precio o acepta la contraoferta del vendedor desde el chat.' },
    { titulo: 'Recibe y califica', texto: 'Encuéntrate en persona o recibe por envío, y califica al vendedor.' },
  ],
  vender: [
    { titulo: 'Toma las fotos', texto: 'Akampar recorta tu producto y le pone fondo de catálogo.' },
    { titulo: 'Pon precio y entrega', texto: 'Decide si aceptas ofertas y si entregas en persona, por envío o ambas.' },
    { titulo: 'Negocia y vende', texto: 'Responde ofertas desde el chat, acuerda la entrega y recibe tu calificación.' },
  ],
} as const

type Modo = keyof typeof PASOS
const MODOS: { id: Modo; label: string }[] = [
  { id: 'comprar', label: 'Quiero comprar' },
  { id: 'vender', label: 'Quiero vender' },
]

export function HowItWorks() {
  const [modo, setModo] = useState<Modo>('comprar')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  // Pestañas accesibles: flechas izquierda/derecha cambian de pestaña
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = MODOS.findIndex((m) => m.id === modo)
    const next = (i + (e.key === 'ArrowRight' ? 1 : MODOS.length - 1)) % MODOS.length
    setModo(MODOS[next].id)
    tabs.current[next]?.focus()
  }

  return (
    <section id="como-funciona" className="seccion como" aria-labelledby="como-titulo">
      <div className="contenedor">
        <span className="eyebrow">Cómo funciona</span>
        <h2 id="como-titulo" className="titulo-seccion">
          Simple de principio a fin
        </h2>

        <div className="pestanas" role="tablist" aria-label="Elige qué quieres hacer" onKeyDown={onKeyDown}>
          {MODOS.map((m, i) => (
            <button
              key={m.id}
              ref={(el) => {
                tabs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`tab-${m.id}`}
              aria-selected={modo === m.id}
              aria-controls="pasos-panel"
              tabIndex={modo === m.id ? 0 : -1}
              className="pestanas__tab"
              onClick={() => setModo(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <ol id="pasos-panel" className="pasos" role="tabpanel" aria-labelledby={`tab-${modo}`}>
          {PASOS[modo].map((paso, i) => (
            <li key={paso.titulo} className="paso">
              <span className="paso__numero" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h3 className="paso__titulo">{paso.titulo}</h3>
                <p className="paso__texto">{paso.texto}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="como__acciones">
          <a href={APP_URL} className="btn btn--bosque">
            Explorar equipo
          </a>
          <a href={`${APP_URL}/publicar`} className="btn btn--contorno-fogata">
            Vender mi equipo
          </a>
        </div>
      </div>
    </section>
  )
}
