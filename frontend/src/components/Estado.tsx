import type { ReactNode } from 'react'
import binoculares from '../assets/img/estado-binoculares.webp'
import brujula from '../assets/img/estado-brujula.webp'
import camara from '../assets/img/estado-camara.webp'
import candado from '../assets/img/estado-candado.webp'
import carpa from '../assets/img/estado-carpa.webp'
import corazon from '../assets/img/estado-corazon.webp'
import dormida from '../assets/img/estado-dormida.webp'
import fogata from '../assets/img/estado-fogata.webp'
import huellas from '../assets/img/estado-huellas.webp'
import mapa from '../assets/img/estado-mapa.webp'
import radio from '../assets/img/estado-radio.webp'
import senal from '../assets/img/estado-senal.webp'
import '../styles/estado.css'

const FOTOS = { binoculares, brujula, camara, candado, carpa, corazon, dormida, fogata, huellas, mapa, radio, senal }

type Props = {
  foto: keyof typeof FOTOS
  titulo: string
  /** Qué pasó y qué hacer. */
  texto?: ReactNode
  /** Botones y enlaces para salir de ahí. */
  children?: ReactNode
  nivel?: 'h1' | 'h2' | 'h3'
  /** Algo falló: el lector de pantalla lo anuncia. */
  alerta?: boolean
  /** Dentro de un panel (chat, pestañas): foto más pequeña. */
  compacto?: boolean
}

/** Pantalla de «aquí no hay nada» o «algo falló»: foto, explicación y la acción para seguir. */
export function Estado({ foto, titulo, texto, children, nivel: Titulo = 'h2', alerta, compacto }: Readonly<Props>) {
  return (
    <div className={compacto ? 'estado estado--compacto' : 'estado'} role={alerta ? 'alert' : undefined}>
      <img className="estado__foto" src={FOTOS[foto]} alt="" decoding="async" />
      <Titulo className="estado__titulo">{titulo}</Titulo>
      {texto && <p className="estado__texto">{texto}</p>}
      {children && <div className="estado__acciones">{children}</div>}
    </div>
  )
}
