/**
 * Permiso de la persona para que sus fotos se analicen con IA al publicar. Apple y Google exigen que
 * lo acepte de forma explícita antes de enviar datos a un tercero; se pregunta una vez y se recuerda.
 */
export type PermisoIA = 'si' | 'no' | null

const CLAVE = 'akampar:permiso-ia'

export function leerPermisoIA(): PermisoIA {
  try {
    const valor = localStorage.getItem(CLAVE)
    return valor === 'si' || valor === 'no' ? valor : null
  } catch {
    return null
  }
}

export function guardarPermisoIA(permiso: 'si' | 'no') {
  try {
    localStorage.setItem(CLAVE, permiso)
  } catch {
    // Sin almacenamiento (modo privado): vale para esta sesión y se vuelve a preguntar la próxima.
  }
}
