// Datos de marca y contenido configurable de la landing.
// Las cifras son provisionales (inventadas para el lanzamiento): cámbialas por datos
// reales antes de publicar; las tiendas y los usuarios penalizan cifras falsas.

/** Sin expresión regular: `/\/+$/` retrocede de forma cuadrática. */
export const trimSlash = (url: string) => {
  let fin = url.length
  while (url[fin - 1] === '/') fin -= 1
  return url.slice(0, fin)
}

/** App web (PWA). "Explorar equipo", "Vender" e "Instalar" llevan aquí. */
export const APP_URL = trimSlash(import.meta.env.VITE_APP_URL ?? 'https://akampar.vercel.app')

/** URL pública de la landing (canonical, Open Graph, sitemap). */
export const SITE_URL = trimSlash(import.meta.env.VITE_SITE_URL ?? 'https://akampar-landing.vercel.app')

export const CONTACT_EMAIL = 'akampar@akampar.com'

export const STATS = {
  articulos: '2.400+',
  ciudades: '18',
  calificacion: '4,8',
} as const

/** Enlaces de tiendas y redes: null hasta que existan (se muestran sin enlace). */
export const STORE_LINKS = {
  appStore: null as string | null,
  googlePlay: null as string | null,
}

export const SOCIAL = [
  { name: 'Instagram', url: null as string | null },
  { name: 'TikTok', url: null as string | null },
  { name: 'Facebook', url: null as string | null },
  { name: 'YouTube', url: null as string | null },
] as const
