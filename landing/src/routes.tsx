import type { ComponentType } from 'react'
import { CONTACT_EMAIL, SITE_URL, trimSlash } from './config'
import { FAQ } from './faq'
import { Home } from './pages/Home'
import { NotFound, Privacidad, Terminos, TratamientoDatos } from './pages/Legal'

export type Ruta = {
  path: string
  title: string
  description: string
  Page: ComponentType
  /** Archivo generado por el prerender (relativo a dist/) */
  file: string
  indexable: boolean
}

export const RUTAS: Ruta[] = [
  {
    path: '/',
    file: 'index.html',
    title: 'Akampar · Compra y vende equipo deportivo y outdoor en Colombia',
    description:
      'Compra, vende y negocia bicicletas, carpas, botas y todo tu equipo de montaña con personas cerca de ti. Perfiles verificados y chat en la app.',
    Page: Home,
    indexable: true,
  },
  {
    path: '/privacidad',
    file: 'privacidad/index.html',
    title: 'Política de privacidad · Akampar',
    description: 'Qué datos recoge Akampar, para qué los usa y cómo eliminar tu cuenta y tus datos.',
    Page: Privacidad,
    indexable: true,
  },
  {
    path: '/terminos',
    file: 'terminos/index.html',
    title: 'Términos y condiciones · Akampar',
    description: 'Reglas para comprar, vender y negociar equipo en Akampar.',
    Page: Terminos,
    indexable: true,
  },
  {
    path: '/tratamiento-datos',
    file: 'tratamiento-datos/index.html',
    title: 'Política de tratamiento de datos personales · Akampar',
    description: 'Cómo trata Akampar tus datos personales según la Ley 1581 de 2012 y cómo ejercer tus derechos.',
    Page: TratamientoDatos,
    indexable: true,
  },
]

export const RUTA_404: Ruta = {
  path: '/404',
  file: '404.html',
  title: 'Página no encontrada · Akampar',
  description: 'La página que buscas no existe.',
  Page: NotFound,
  indexable: false,
}

const normalizar = (path: string) => (path.length > 1 ? trimSlash(path) : path)

export const resolverRuta = (path: string) => RUTAS.find((r) => r.path === normalizar(path)) ?? RUTA_404

const escapar = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** Etiquetas <head> por página: título, descripción, canonical, Open Graph y datos estructurados. */
export function headDe(ruta: Ruta, ogImage: string) {
  const url = `${SITE_URL}${ruta.path === '/' ? '/' : ruta.path}`
  const img = ogImage.startsWith('http') ? ogImage : `${SITE_URL}${ogImage}`
  const tags = [
    `<title>${escapar(ruta.title)}</title>`,
    `<meta name="description" content="${escapar(ruta.description)}" />`,
    ruta.indexable
      ? `<link rel="canonical" href="${url}" />`
      : `<meta name="robots" content="noindex" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Akampar" />`,
    `<meta property="og:locale" content="es_CO" />`,
    `<meta property="og:title" content="${escapar(ruta.title)}" />`,
    `<meta property="og:description" content="${escapar(ruta.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ]

  if (ruta.path === '/') {
    const ld = [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Akampar',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/icon-512.png`,
        email: CONTACT_EMAIL,
        areaServed: 'CO',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Akampar',
        url: `${SITE_URL}/`,
        inLanguage: 'es-CO',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ.map((f) => ({
          '@type': 'Question',
          name: f.p,
          acceptedAnswer: { '@type': 'Answer', text: f.r },
        })),
      },
    ]
    const datos = JSON.stringify(ld).replaceAll('<', String.raw`\u003c`)
    tags.push(`<script type="application/ld+json">${datos}</script>`)
  }

  return tags.join('\n    ')
}
