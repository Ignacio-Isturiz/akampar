import { describe, expect, it } from 'vitest'
import { esPrivada, rutaIngreso } from './acceso'

describe('acceso', () => {
  it.each(['/chat', '/chat/abc', '/favoritos', '/notificaciones', '/publicar', '/publicar/precio', '/perfil/operaciones', '/perfil/eliminar-cuenta', '/publicacion/x1/oferta'])(
    '%s exige sesión',
    (ruta) => expect(esPrivada(ruta)).toBe(true),
  )
  it.each(['/', '/buscar', '/categoria/ciclismo', '/publicacion/x1', '/perfil', '/perfil/ajustes', '/chatear', '/ingresar'])(
    '%s es pública',
    (ruta) => expect(esPrivada(ruta)).toBe(false),
  )
  it('vuelve a la pantalla de origen con su búsqueda', () => {
    expect(rutaIngreso('/chat/a', '?b=1')).toBe('/ingresar?volver=%2Fchat%2Fa%3Fb%3D1')
    expect(rutaIngreso('//malo.com')).toBe('/ingresar?volver=%2F')
  })
})
