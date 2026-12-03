// Contenido de los banners del inicio. Cuando exista el backend, estas listas
// llegan por `api()` (src/lib/api.ts) con la misma forma.
//
// Las fotos van SIN texto: títulos y botones se escriben aquí para que se vean nítidos en
// cualquier pantalla y los lean los lectores de pantalla.
import anchoAgua from '../assets/img/promo-ancho-agua.webp'
import anchoExplorando from '../assets/img/promo-ancho-explorando.webp'
import colAcuaticos from '../assets/img/promo-col-acuaticos.webp'
import colCamping from '../assets/img/promo-col-camping.webp'
import colCiclismo from '../assets/img/promo-col-ciclismo.webp'
import colSenderismo from '../assets/img/promo-col-senderismo.webp'
import duoAventuras from '../assets/img/promo-duo-aventuras.webp'
import duoPublica from '../assets/img/promo-duo-publica.webp'

export type Banner = {
  id: string
  titulo: string
  texto?: string
  accion: string
  /** Ruta interna que abre al tocarlo */
  a: string
  foto: string
  /** `object-position` si el recorte necesita centrarse en otro punto */
  foco?: string
  /** Foto de fondo claro: velo claro y texto oscuro */
  claro?: boolean
}

export type TarjetaColeccion = {
  id: string
  titulo: string
  a: string
  foto: string
  /** Color de fondo de la tarjeta (el mismo del fondo de la foto de estudio) */
  fondo: string
  /** Color del título según el fondo */
  tinta: 'clara' | 'oscura'
}

/** Banner ancho entre los dos bloques de productos; uno por pestaña. */
export const BANNER_ANCHO: Record<'zona' | 'explora', Banner> = {
  zona: {
    id: 'sigue-explorando',
    titulo: 'Sigue explorando',
    texto: 'Equipo confiable para llegar más lejos',
    accion: 'Descubrir más',
    a: '/coleccion/senderismo',
    foto: anchoExplorando,
    foco: '84% 40%',
  },
  explora: {
    id: 'rutas-de-agua',
    titulo: 'Rutas de agua',
    texto: 'Kayaks, remos y chalecos para tu próxima salida',
    accion: 'Ver colección',
    a: '/coleccion/kayak',
    foto: anchoAgua,
    foco: '82% 60%',
  },
}

export const TARJETAS: TarjetaColeccion[] = [
  { id: 'ciclismo', titulo: 'Todo para rodar', a: '/categoria/ciclismo', foto: colCiclismo, fondo: '#1f4a31', tinta: 'clara' },
  { id: 'camping', titulo: 'Noches de camping', a: '/categoria/camping', foto: colCamping, fondo: '#bb420f', tinta: 'clara' },
  { id: 'senderismo', titulo: 'Camina más lejos', a: '/categoria/senderismo', foto: colSenderismo, fondo: '#f8d0b4', tinta: 'oscura' },
  { id: 'acuaticos', titulo: 'Al agua', a: '/categoria/acuaticos', foto: colAcuaticos, fondo: '#c8e5d1', tinta: 'oscura' },
]

/** Pareja de banners al final del inicio: una colección y un aviso. */
export const DUO: Banner[] = [
  {
    id: 'aventuras',
    titulo: 'Aventuras sin límites',
    accion: 'Ver más',
    a: '/coleccion/camping-de-montana',
    foto: duoAventuras,
    foco: '85% 70%',
    claro: true,
  },
  {
    id: 'publica',
    titulo: 'Vende lo que ya no usas',
    texto: 'Publica en pocos pasos',
    accion: 'Publicar',
    a: '/publicar',
    foto: duoPublica,
    foco: '85% 60%',
    claro: true,
  },
]
