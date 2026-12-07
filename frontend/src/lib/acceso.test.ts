import { describe, expect, it } from 'vitest'
import { esEdicion, esPrivada, pideCelular, rutaCompletarPerfil, rutaIngreso } from './acceso'

describe('acceso', () => {
  it.each(['/chat', '/chat/abc', '/favoritos', '/notificaciones', '/publicar', '/publicar/precio', '/perfil/operaciones', '/perfil/eliminar-cuenta', '/perfil/editar', '/publicacion/x1/oferta', '/publicacion/x1/editar', '/publicacion/x1/editar/precio'])(
    '%s exige sesión',
    (ruta) => expect(esPrivada(ruta)).toBe(true),
  )
  it.each(['/', '/buscar', '/categoria/ciclismo', '/publicacion/x1', '/publicacion/x1/editarla', '/perfil', '/perfil/ajustes', '/chatear', '/ingresar'])(
    '%s es pública',
    (ruta) => expect(esPrivada(ruta)).toBe(false),
  )
  it('reconoce el flujo de editar una publicación (pantalla completa en móvil)', () => {
    expect(esEdicion('/publicacion/x1/editar')).toBe(true)
    expect(esEdicion('/publicacion/x1/editar/vista-previa')).toBe(true)
    expect(esEdicion('/publicacion/x1')).toBe(false)
    expect(esEdicion('/publicacion/x1/oferta')).toBe(false)
  })
  it('pide el celular solo para comprar, vender y chatear', () => {
    for (const ruta of ['/publicar', '/publicar/precio', '/chat/a', '/publicacion/x1/oferta', '/publicacion/x1/editar']) expect(pideCelular(ruta)).toBe(true)
    // Nunca bloquea la cuenta: completarla, ver avisos o borrarla.
    for (const ruta of ['/perfil/editar', '/perfil/eliminar-cuenta', '/favoritos', '/publicacion/x1', '/']) expect(pideCelular(ruta)).toBe(false)
    expect(rutaCompletarPerfil('/publicar')).toBe('/perfil/editar?volver=%2Fpublicar')
  })
  it('vuelve a la pantalla de origen con su búsqueda', () => {
    expect(rutaIngreso('/chat/a', '?b=1')).toBe('/ingresar?volver=%2Fchat%2Fa%3Fb%3D1')
    expect(rutaIngreso('//malo.com')).toBe('/ingresar?volver=%2F')
  })
})
