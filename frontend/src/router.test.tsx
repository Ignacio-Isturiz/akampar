import type { RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { RequiereSesion } from './components/RequiereSesion'
import { esPrivada } from './lib/acceso'
import { router } from './router'

/** Todas las rutas con su ruta completa y si quedan dentro de <RequiereSesion />. */
function aplanar(rutas: RouteObject[], base = '', protegida = false): [string, boolean][] {
  return rutas.flatMap((r) => {
    const ruta = r.path ? `${base}/${r.path}`.replace(/\/+/g, '/') : base || '/'
    const dentro = protegida || (r.element as { type?: unknown } | undefined)?.type === RequiereSesion
    const propia: [string, boolean][] = r.path || r.index ? [[ruta, dentro]] : []
    return [...propia, ...aplanar(r.children ?? [], r.path ? ruta : base, dentro)]
  })
}

describe('protección de rutas', () => {
  const rutas = aplanar(router.routes as RouteObject[]).filter(([ruta]) => ruta !== '/*')

  it('protege exactamente las rutas privadas de `lib/acceso.ts`', () => {
    for (const [ruta, protegida] of rutas) {
      const ejemplo = ruta.replace(/:[^/]+/g, 'x1')
      expect([ruta, protegida]).toEqual([ruta, esPrivada(ejemplo)])
    }
  })

  it('deja públicos el inicio, buscar y el detalle', () => {
    const publicas = rutas.filter(([, protegida]) => !protegida).map(([ruta]) => ruta)
    expect(publicas).toEqual(expect.arrayContaining(['/', '/buscar', '/publicacion/:id', '/ingresar']))
  })
})
