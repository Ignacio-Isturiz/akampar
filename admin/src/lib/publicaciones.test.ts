import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from './api'
import * as pub from './publicaciones'

let conSesion: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  conSesion = vi.spyOn(api, 'conSesion').mockResolvedValue(undefined)
})
const ultima = () => {
  const [ruta, init] = conSesion.mock.lastCall as [string, RequestInit?]
  return { ruta, method: init?.method ?? 'GET' }
}

describe('publicaciones del panel', () => {
  it('lista con filtros codificados', async () => {
    await pub.listarPublicaciones('carpa & co', 'oculta', 2)
    expect(ultima().ruta).toBe('/publicaciones?q=carpa+%26+co&situacion=oculta&pagina=2')
  })
  it('oculta con motivo y vuelve a mostrar', async () => {
    await pub.ocultar('a/b', ' Réplica ')
    expect(ultima()).toEqual({ ruta: '/publicaciones/a%2Fb/ocultar', method: 'POST' })
    const [, init] = conSesion.mock.lastCall as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ motivo: 'Réplica' })
    await pub.mostrar('a/b')
    expect(ultima().method).toBe('DELETE')
  })
  it('lee la actividad y la auditoría', async () => {
    await pub.listarMovimientos('actividad', 1)
    expect(ultima().ruta).toBe('/actividad')
    await pub.listarMovimientos('auditoria', 3)
    expect(ultima().ruta).toBe('/auditoria?pagina=3')
    await pub.listarMovimientos('auditoria', 1, 'cuentas')
    expect(ultima().ruta).toBe('/auditoria?tema=cuentas')
  })
})

describe('textos', () => {
  it('cuenta páginas y da formato', () => {
    expect(pub.totalPaginas({ items: [], total: 0, pagina: 1, porPagina: 20 })).toBe(1)
    expect(pub.totalPaginas({ items: [], total: 41, pagina: 1, porPagina: 20 })).toBe(3)
    expect(pub.formatoPrecio(1500000)).toContain('1')
  })
})

describe('moderación', () => {
  const original = {
    id: 'p1',
    titulo: 'Carpa',
    descripcion: 'Carpa para 4 personas',
    estado: 'Usado' as const,
    precio: 100,
    situacion: 'activa' as const,
    categoria: { slug: 'camping', nombre: 'Camping' },
    subcategoria: { slug: 'carpas', nombre: 'Carpas' },
    fotos: [],
    vendedor: { id: 'v', nombre: 'Ana', ciudad: null },
  }
  it('lee, edita y elimina', async () => {
    await pub.detallePublicacion('a/b')
    expect(ultima()).toEqual({ ruta: '/publicaciones/a%2Fb', method: 'GET' })
    await pub.editarPublicacion('a/b', { precio: 5 })
    expect(ultima().method).toBe('PATCH')
    await pub.eliminarPublicacion('a/b')
    expect(ultima().method).toBe('DELETE')
  })
  it('envía solo lo que cambió', () => {
    const igual = { titulo: 'Carpa', precio: 100, categoria: 'camping', subcategoria: 'carpas', quitarFotos: [] }
    expect(pub.diferencias(original, igual)).toEqual({})
    expect(pub.diferencias(original, { ...igual, precio: 90, quitarFotos: ['f'] })).toEqual({ precio: 90, quitarFotos: ['f'] })
    expect(pub.diferencias(original, { categoria: 'camping', subcategoria: 'sacos' })).toEqual({
      categoria: 'camping',
      subcategoria: 'sacos',
    })
    expect(pub.diferencias(original, { categoria: 'running', subcategoria: null })).toEqual({ categoria: 'running' })
  })
})
