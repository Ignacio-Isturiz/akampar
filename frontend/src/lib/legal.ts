// Las páginas legales viven en la landing (akampar.com); la app las enlaza.
export const SITIO = (import.meta.env.VITE_SITE_URL ?? 'https://akampar.com').replace(/\/+$/, '')

export const URL_TERMINOS = `${SITIO}/terminos`
export const URL_PRIVACIDAD = `${SITIO}/privacidad`
export const URL_TRATAMIENTO_DATOS = `${SITIO}/tratamiento-datos`
export const CORREO_SOPORTE = 'akampar@akampar.com'
