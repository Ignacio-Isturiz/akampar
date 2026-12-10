/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL absoluta del backend (solo builds móviles). Vacío en web → usa `/api` relativo. */
  readonly VITE_API_URL?: string
  /** URL de la landing (páginas legales). Por defecto https://akampar.com */
  readonly VITE_SITE_URL?: string
  /** URL pública de la app web (enlaces para compartir desde el teléfono). Por defecto https://akampar.vercel.app */
  readonly VITE_APP_URL?: string
  /** Teselas del mapa (`https://…/{z}/{x}/{y}.png`). Por defecto, OpenStreetMap. */
  readonly VITE_MAP_TILES?: string
  /** Crédito que exige el proveedor del mapa (HTML). */
  readonly VITE_MAP_ATTRIBUTION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
