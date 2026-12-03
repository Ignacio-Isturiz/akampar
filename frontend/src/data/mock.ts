// Datos de ejemplo mientras no exista el backend. Cuando haya API, estas listas se
// reemplazan por llamadas con `api()` (src/lib/api.ts) sin cambiar los componentes.
import hexBici from '../assets/img/hex-bici.webp'
import hexBotas from '../assets/img/hex-botas.webp'
import hexCamping from '../assets/img/hex-camping.webp'
import hexMochila from '../assets/img/hex-mochila.webp'
import bannerCamping from '../assets/img/banner-camping.webp'
import bannerCampingAncho from '../assets/img/banner-camping-ancho.webp'
import bannerBici from '../assets/img/banner-bici.webp'
import bannerBiciAncho from '../assets/img/banner-bici-ancho.webp'
import bannerKayak from '../assets/img/banner-kayak.webp'
import bannerKayakAncho from '../assets/img/banner-kayak-ancho.webp'
import bannerSenderismo from '../assets/img/banner-senderismo.webp'
import bannerSenderismoAncho from '../assets/img/banner-senderismo-ancho.webp'
import iconBici from '../assets/img/icon-bici.webp'
import iconBotas from '../assets/img/icon-botas.webp'
import iconCarpa from '../assets/img/icon-carpa.webp'
import iconEscalada from '../assets/img/icon-escalada.webp'
import iconKayak from '../assets/img/icon-kayak.webp'
import iconPesca from '../assets/img/icon-pesca.webp'
import prodBici from '../assets/img/prod-bici.webp'
import prodBotas from '../assets/img/prod-botas.webp'
import prodCana from '../assets/img/prod-cana.webp'
import prodCarpa from '../assets/img/prod-carpa.webp'
import prodCasco from '../assets/img/prod-casco.webp'
import prodMochila from '../assets/img/prod-mochila.webp'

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

export type Publicacion = {
  id: string
  titulo: string
  precio: number
  estado: string
  km: number
  /** Ciudad o barrio (se muestra en «Explora más») */
  ciudad: string
  foto: string
  banda: 'verde' | 'naranja'
}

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

export const CATEGORIAS: Categoria[] = [
  { slug: 'ciclismo', nombre: 'Ciclismo', icono: iconBici },
  { slug: 'camping', nombre: 'Camping', icono: iconCarpa },
  { slug: 'pesca', nombre: 'Pesca', icono: iconPesca },
  { slug: 'senderismo', nombre: 'Senderismo', icono: iconBotas },
  { slug: 'escalada', nombre: 'Escalada', icono: iconEscalada },
  { slug: 'acuaticos', nombre: 'Acuáticos', icono: iconKayak },
]

export const UBICACION = { zona: 'Laureles, Medellín', radioKm: 10 }

type Base = Omit<Publicacion, 'id' | 'km' | 'ciudad'>

// Catálogo base: se repite con distintas distancias y ciudades para llenar las páginas
const BASE: Base[] = [
  { titulo: 'Bicicleta MTB GW Zeta', precio: 1_200_000, estado: 'Buen estado', foto: prodBici, banda: 'verde' },
  { titulo: 'Carpa domo 4 personas', precio: 450_000, estado: 'Como nuevo', foto: prodCarpa, banda: 'naranja' },
  { titulo: 'Mochila trekking 50 L', precio: 280_000, estado: 'Como nuevo', foto: prodMochila, banda: 'verde' },
  { titulo: 'Botas de montaña T. 42', precio: 320_000, estado: 'Buen estado', foto: prodBotas, banda: 'naranja' },
  { titulo: 'Casco MTB talla M', precio: 150_000, estado: 'Como nuevo', foto: prodCasco, banda: 'verde' },
  { titulo: 'Caña de pesca + carrete', precio: 210_000, estado: 'Buen estado', foto: prodCana, banda: 'naranja' },
  { titulo: 'Bicicleta rígida 29"', precio: 980_000, estado: 'Usado', foto: prodBici, banda: 'naranja' },
  { titulo: 'Carpa 2 personas ultraligera', precio: 390_000, estado: 'Buen estado', foto: prodCarpa, banda: 'verde' },
  { titulo: 'Mochila de ataque 30 L', precio: 160_000, estado: 'Buen estado', foto: prodMochila, banda: 'naranja' },
  { titulo: 'Botas trekking mujer T. 38', precio: 260_000, estado: 'Como nuevo', foto: prodBotas, banda: 'verde' },
  { titulo: 'Casco de ruta ventilado', precio: 120_000, estado: 'Usado', foto: prodCasco, banda: 'naranja' },
  { titulo: 'Caña telescópica 2,1 m', precio: 140_000, estado: 'Como nuevo', foto: prodCana, banda: 'verde' },
]

const BARRIOS = ['Laureles', 'Estadio', 'Belén', 'El Poblado', 'Envigado', 'Robledo', 'Bello', 'Itagüí']
const CIUDADES = ['Bogotá', 'Cali', 'Medellín', 'Manizales', 'Pereira', 'Bucaramanga', 'Cartagena', 'Villa de Leyva', 'Santa Marta', 'Armenia', 'Pasto']

/** Publicaciones a menos de 10 km (24 → 3 páginas de 8). Las 4 primeras son las del diseño. */
export const POR_TU_ZONA: Publicacion[] = Array.from({ length: 24 }, (_, i) => {
  const b = BASE[i % BASE.length]
  const km = i < 4 ? [3, 5, 1, 2][i] : 1 + ((i * 7) % 9)
  return { ...b, id: `z${i + 1}`, km, ciudad: BARRIOS[i % BARRIOS.length] }
})

/** «Explora más»: lo publicado en todo el país (32 → 4 páginas de 8). */
export const EXPLORA_MAS: Publicacion[] = Array.from({ length: 32 }, (_, i) => {
  const b = BASE[(i * 5 + 3) % BASE.length]
  const ajuste = 1 + (((i * 13) % 7) - 3) * 0.05
  return {
    ...b,
    id: `e${i + 1}`,
    precio: Math.round((b.precio * ajuste) / 10_000) * 10_000,
    km: 12 + ((i * 37) % 400),
    ciudad: CIUDADES[i % CIUDADES.length],
  }
})

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
/** $1.200.000 (sin espacio tras el símbolo, como en el diseño) */
export const formatoPrecio = (valor: number) => cop.format(valor).replace(/\s/g, '')

// ============ Detalle de publicación ============

export type Detalle = {
  publicacion: Publicacion
  categoria: { slug: string; nombre: string }
  /** Foto recortada y mejorada con IA (la grande por defecto) */
  fotoIA: string
  /** Fotos reales que tomó el vendedor (miniaturas) */
  fotosReales: string[]
  negociable: boolean
  envio: boolean
  etiquetas: string[]
  ficha: [string, string][]
  descripcion: string
  vendedor: { nombre: string; verificado: boolean; calificacion: number; ventas: number; ciudad: string }
}

const CATEGORIA_POR_FOTO = new Map<string, Detalle['categoria']>([
  [prodBici, { slug: 'ciclismo', nombre: 'Ciclismo' }],
  [prodCasco, { slug: 'ciclismo', nombre: 'Ciclismo' }],
  [prodCarpa, { slug: 'camping', nombre: 'Camping' }],
  [prodMochila, { slug: 'senderismo', nombre: 'Senderismo' }],
  [prodBotas, { slug: 'senderismo', nombre: 'Senderismo' }],
  [prodCana, { slug: 'pesca', nombre: 'Pesca' }],
])

const FICHA_BICI: [string, string][] = [
  ['Marca', 'GW'],
  ['Modelo', 'Zeta'],
  ['Talla', 'M'],
  ['Estado', 'Buen estado'],
]

// Fotos reales de ejemplo (en producción son las que sube el vendedor desde la cámara)
const REALES_EJEMPLO = [hexBici, hexCamping, hexMochila, hexBotas]

/** Busca una publicación por id; devuelve null si no existe. */
export function buscarDetalle(id: string): Detalle | null {
  const p = [...POR_TU_ZONA, ...EXPLORA_MAS].find((x) => x.id === id)
  if (!p) return null
  const esBici = p.titulo.startsWith('Bicicleta MTB')
  return {
    publicacion: p,
    categoria: CATEGORIA_POR_FOTO.get(p.foto) ?? { slug: 'ciclismo', nombre: 'Ciclismo' },
    fotoIA: p.foto,
    fotosReales: REALES_EJEMPLO,
    negociable: true,
    envio: true,
    // Siempre se declara que el artículo es usado (sin repetirlo si ya es su estado)
    etiquetas: [...new Set(['Usado', p.estado]), 'Entrega y envío', `${p.ciudad} · ${p.km} km`],
    ficha: esBici
      ? FICHA_BICI
      : [
          ['Estado', p.estado],
          ['Ubicación', p.ciudad],
        ],
    descripcion: esBici
      ? 'Muy bien cuidada, con mantenimiento al día. Incluye casco y luces. Se entrega en Laureles o se envía a toda Colombia.'
      : 'Equipo bien cuidado, listo para tu próxima salida. Se entrega en persona o se envía a toda Colombia.',
    vendedor: { nombre: 'Juan Pérez', verificado: true, calificacion: 4.8, ventas: 23, ciudad: 'Medellín' },
  }
}
