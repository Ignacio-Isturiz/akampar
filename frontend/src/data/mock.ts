// Datos de ejemplo mientras no exista el backend. Cuando haya API, estas listas se
// reemplazan por llamadas con `api()` (src/lib/api.ts) sin cambiar los componentes.
import bannerCamping from '../assets/img/banner-camping.webp'
import bannerCampingAncho from '../assets/img/banner-camping-ancho.webp'
import bannerBici from '../assets/img/banner-bici.webp'
import bannerBiciAncho from '../assets/img/banner-bici-ancho.webp'
import bannerKayak from '../assets/img/banner-kayak.webp'
import bannerKayakAncho from '../assets/img/banner-kayak-ancho.webp'
import bannerSenderismo from '../assets/img/banner-senderismo.webp'
import bannerSenderismoAncho from '../assets/img/banner-senderismo-ancho.webp'
import iconAcuaticos from '../assets/img/icon-acuaticos.webp'
import iconCiclismo from '../assets/img/icon-ciclismo.webp'
import iconCombate from '../assets/img/icon-combate.webp'
import iconFutbol from '../assets/img/icon-futbol.webp'
import iconGimnasio from '../assets/img/icon-gimnasio.webp'
import iconInvierno from '../assets/img/icon-invierno.webp'
import iconMontana from '../assets/img/icon-montana.webp'
import iconPatinaje from '../assets/img/icon-patinaje.webp'
import iconRaqueta from '../assets/img/icon-raqueta.webp'
import iconRunning from '../assets/img/icon-running.webp'
import iconTiro from '../assets/img/icon-tiro.webp'

export type Diapositiva = {
  /** Colección que abre al tocar la foto */
  slug: string
  coleccion: string
  /** Titular de la portada web: la parte `destacado` va en verde */
  titulo: string
  destacado: string
  texto: string
  /** Foto rectangular (móvil y tableta) */
  ancha: string
  /** Foto cuadrada (web) */
  cuadrada: string
  /** `object-position` si el recorte necesita centrarse en otro punto */
  foco?: string
}

export type Categoria = { slug: string; nombre: string; icono: string }

/** Banner del inicio. */
export const PORTADA: Diapositiva[] = [
  {
    slug: 'camping-de-montana',
    coleccion: 'Camping de montaña',
    titulo: 'Tu próxima noche,',
    destacado: 'bajo las estrellas.',
    texto: 'Encuentra carpas y morrales en buen estado, listos para salir otra vez.',
    ancha: bannerCampingAncho,
    cuadrada: bannerCamping,
    foco: '70% 50%',
  },
  {
    slug: 'ciclismo-de-montana',
    coleccion: 'Ciclismo de montaña',
    titulo: 'Tu próxima ruta,',
    destacado: 'sobre dos ruedas.',
    texto: 'Bicicletas, cascos y accesorios. Haz una oferta y negocia el precio desde el chat.',
    ancha: bannerBiciAncho,
    cuadrada: bannerBici,
    foco: '75% 50%',
  },
  {
    slug: 'kayak',
    coleccion: 'Kayak y deportes de agua',
    titulo: 'Lánzate al agua',
    destacado: 'sin pagar de más.',
    texto: 'Kayaks, remos y chalecos para tu próxima salida al agua.',
    ancha: bannerKayakAncho,
    cuadrada: bannerKayak,
    foco: '65% 50%',
  },
  {
    slug: 'senderismo',
    coleccion: 'Senderismo y trekking',
    titulo: 'Camina hasta la cima,',
    destacado: 'bien equipado.',
    texto: 'Botas, bastones y mochilas en buen estado para la montaña.',
    ancha: bannerSenderismoAncho,
    cuadrada: bannerSenderismo,
    foco: '75% 50%',
  },
]

/** Las categorías del Inicio, en este orden (Tiro deportivo va entre las primeras a propósito). */
export const CATEGORIAS: Categoria[] = [
  { slug: 'futbol', nombre: 'Fútbol y deportes de equipo', icono: iconFutbol },
  { slug: 'tiro-deportivo', nombre: 'Tiro deportivo', icono: iconTiro },
  { slug: 'ciclismo', nombre: 'Ciclismo', icono: iconCiclismo },
  { slug: 'running', nombre: 'Running y atletismo', icono: iconRunning },
  { slug: 'gimnasio', nombre: 'Gimnasio y fitness', icono: iconGimnasio },
  { slug: 'acuaticos', nombre: 'Deportes acuáticos', icono: iconAcuaticos },
  { slug: 'montana-y-camping', nombre: 'Montaña y camping', icono: iconMontana },
  { slug: 'raqueta', nombre: 'Deportes de raqueta', icono: iconRaqueta },
  { slug: 'patinaje', nombre: 'Patinaje y ruedas', icono: iconPatinaje },
  { slug: 'combate', nombre: 'Combate y artes marciales', icono: iconCombate },
  { slug: 'invierno', nombre: 'Deportes de invierno', icono: iconInvierno },
]

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
/** $1.200.000 (sin espacio tras el símbolo, como en el diseño) */
export const formatoPrecio = (valor: number) => cop.format(valor).replace(/\s/g, '')
