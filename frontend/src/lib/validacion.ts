/**
 * Reglas de validación de los formularios de cuenta. Las mismas reglas debe aplicarlas
 * el backend: aquí solo sirven para avisar al usuario mientras escribe.
 */

const RE_CORREO = /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/
// Celular (3xx) o fijo nacional (60x) de Colombia: 10 dígitos
const RE_TELEFONO = /^(3\d{9}|60\d{8})$/

export const LARGO_MIN_CONTRASENA = 8

export const REGLAS_CONTRASENA = [
  { id: 'largo', texto: `${LARGO_MIN_CONTRASENA} o más caracteres`, cumple: (v: string) => v.length >= LARGO_MIN_CONTRASENA },
  { id: 'mayus', texto: 'Mayúscula y minúscula', cumple: (v: string) => /\p{Lu}/u.test(v) && /\p{Ll}/u.test(v) },
  { id: 'numero', texto: 'Un número', cumple: (v: string) => /\d/.test(v) },
  { id: 'especial', texto: 'Un carácter especial (!@#$…)', cumple: (v: string) => /[^\p{L}\p{N}\s]/u.test(v) },
] as const

export function validarCorreo(v: string): string | undefined {
  const correo = v.trim()
  if (!correo) return 'Escribe tu correo electrónico.'
  if (!RE_CORREO.test(correo)) return 'Revisa el correo: debe verse como nombre@correo.com.'
  return undefined
}

export function validarNombre(v: string): string | undefined {
  const nombre = v.trim()
  if (!nombre) return 'Escribe tu nombre.'
  if (nombre.length < 2) return 'El nombre es muy corto.'
  if (nombre.length > 60) return 'Usa máximo 60 caracteres.'
  if (!/^\p{L}[\p{L}\s'.-]*$/u.test(nombre)) return 'Usa solo letras y espacios.'
  return undefined
}

/** Deja solo los dígitos del teléfono (sin el indicativo +57). */
export function soloDigitosTelefono(v: string): string {
  let d = v.replace(/\D/g, '')
  if (d.length > 10 && d.startsWith('57')) d = d.slice(2)
  return d.slice(0, 10)
}

/** «3001234567» → «300 123 4567» mientras se escribe. */
export function formatearTelefono(v: string): string {
  const d = soloDigitosTelefono(v)
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(' ')
}

export function validarTelefono(v: string): string | undefined {
  const d = soloDigitosTelefono(v)
  if (!d) return 'Escribe tu número de celular.'
  if (d.length < 10) return 'El número debe tener 10 dígitos.'
  if (!RE_TELEFONO.test(d)) return 'Usa un celular colombiano (empieza por 3).'
  return undefined
}

export function validarContrasenaNueva(v: string): string | undefined {
  if (!v) return 'Crea una contraseña.'
  const falta = REGLAS_CONTRASENA.find((r) => !r.cumple(v))
  return falta ? `Falta: ${falta.texto.toLowerCase()}.` : undefined
}

export function validarConfirmacion(contrasena: string, confirmacion: string): string | undefined {
  if (!confirmacion) return 'Repite la contraseña.'
  if (contrasena !== confirmacion) return 'Las contraseñas no coinciden.'
  return undefined
}

export function validarCodigo(v: string): string | undefined {
  if (!v) return 'Escribe el código de 6 dígitos.'
  if (!/^\d{6}$/.test(v)) return 'El código tiene 6 dígitos.'
  return undefined
}

/** Destino seguro tras iniciar sesión: solo rutas internas (evita redirecciones abiertas). */
export function destinoSeguro(v: string | null | undefined, porDefecto = '/'): string {
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return porDefecto
  return v
}

/** «juan@correo.com» → «ju•••@correo.com», para mostrar a dónde se envió el código. */
export function ocultarCorreo(correo: string): string {
  const [usuario, dominio] = correo.split('@')
  if (!dominio) return correo
  return `${usuario.slice(0, 2)}${'•'.repeat(Math.max(usuario.length - 2, 3))}@${dominio}`
}
