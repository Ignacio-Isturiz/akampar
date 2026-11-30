/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL absoluta del backend (solo builds móviles). Vacío en web → usa `/api` relativo. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
