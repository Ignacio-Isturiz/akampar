import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { ErrorFoto } from './fotos'
import * as pub from './publicaciones'

const { apiConSesion, comprimirFoto } = vi.hoisted(() => ({ apiConSesion: vi.fn(), comprimirFoto: vi.fn() }))
vi.mock('./sesionApi', () => ({ apiConSesion }))
vi.mock('./fotos', async (original) => ({ ...(await original<typeof import('./fotos')>()), comprimirFoto }))

const datos: pub.DatosPublicacion = {
  titulo: 'Carpa',
  descripcion: 'Casi nueva',
  estado: 'Como nuevo',
  categoria: 'camping',
  subcategoria: '',
  atributos: {},
  precio: 100000,
  aceptaOfertas: false,
  precioMinimo: 0,
}
const foto = () => new File(['x'], 'f.jpg')

beforeEach(() => {
  vi.clearAllMocks()
  comprimirFoto.mockResolvedValue(new Blob(['w'], { type: 'image/webp' }))
})

describe('aParametros', () => {
  it('no envía nada cuando no hay filtros', () => {
    expect(pub.aParametros({})).toBe('')
    expect(pub.aParametros({ q: '  ', orden: 'recientes', pagina: 1 })).toBe('')
  })
  it('envía solo lo elegido', () => {
    const t = pub.aParametros({ q: ' carpa ', categoria: 'camping', min: 0, max: 5, estados: ['a', 'b'], ofertas: true, ciudad: 'Cali', ids: ['1', '2'], orden: 'menor', pagina: 2, porPagina: 12 })
    const p = new URLSearchParams(t)
    expect(Object.fromEntries(p)).toEqual({
      q: 'carpa', categoria: 'camping', min: '0', max: '5', estados: 'a,b', ofertas: 'true', ciudad: 'Cali', ids: '1,2', orden: 'menor', pagina: '2', porPagina: '12',
    })
  })
})

describe('aParametros del motor de búsqueda', () => {
  it('envía subcategoría, colores, datos de ficha y pide los conteos', () => {
    const p = new URLSearchParams(
      pub.aParametros({ subcategoria: 'ciclismo-bicicletas', colores: ['Negro', 'Rojo'], atributos: { marca: ['trek', 'gw'], talla: [], rodado: ['27 5'] }, orden: 'relevantes', facetas: true }),
    )
    expect(p.get('subcategoria')).toBe('ciclismo-bicicletas')
    expect(p.get('colores')).toBe('Negro,Rojo')
    // «|» separa valores (uno puede llevar coma); un dato sin valores no viaja.
    expect(p.getAll('atr')).toEqual(['marca:trek|gw', 'rodado:27 5'])
    expect(p.get('orden')).toBe('relevantes')
    expect(p.get('facetas')).toBe('true')
  })
})

describe('sugerencias y valores usados', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ busquedas: [], categorias: [], publicaciones: [], valores: ['Trek'] })))
  })
  it('pide sugerencias con el texto codificado y recortado', async () => {
    await pub.sugerir('  bici & casco  ')
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain('/api/v1/publicaciones/sugerencias?q=bici+%26+casco')
  })
  it('pide los valores usados de un atributo y devuelve solo la lista', async () => {
    expect(await pub.valoresUsados('a1', 'tr')).toEqual(['Trek'])
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain('/api/v1/publicaciones/valores?atributo=a1&q=tr')
  })
})

describe('lectura', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json({ items: [{ id: 'b' }, { id: 'a' }], url })))
  })
  it('lista y pide el detalle con el id codificado', async () => {
    await pub.listarPublicaciones({ q: 'x' })
    await pub.detallePublicacion('a/b')
    await pub.perfilVendedor('v/1')
    const urls = vi.mocked(fetch).mock.calls.map((c) => String(c[0]))
    expect(urls[0]).toContain('/api/v1/publicaciones?q=x')
    expect(urls[1]).toContain('/api/v1/publicaciones/a%2Fb')
    expect(urls[2]).toContain('/api/v1/vendedores/v%2F1')
  })
  it('favoritos salen en el orden guardado y omite los que ya no existen', async () => {
    const r = await pub.listarPorIds(['a', 'z', 'b'])
    expect(r.map((t) => t.id)).toEqual(['a', 'b'])
    expect(await pub.listarPorIds([])).toEqual([])
  })
})

describe('crearPublicacion', () => {
  it('sube cada foto y crea la publicación con sus claves', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    let n = 0
    apiConSesion.mockImplementation(async (ruta: string) => {
      if (ruta.endsWith('/fotos')) return { clave: `k${++n}`, url: 'https://r2/x', cabeceras: { 'Content-Type': 'image/webp' } }
      if (ruta.endsWith('/recorte')) return { clave: 'recortada' }
      return { id: 'nueva' }
    })
    const avance = vi.fn()

    const creada = await pub.crearPublicacion(datos, [foto(), foto(), foto(), foto()], avance)

    expect(creada).toEqual({ id: 'nueva' })
    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(avance).toHaveBeenLastCalledWith(4, 4)
    const [, init] = apiConSesion.mock.calls.at(-1) as [string, RequestInit]
    const cuerpo = JSON.parse(init.body as string)
    expect(cuerpo.fotos).toHaveLength(4)
    // Sin color elegido viaja como null, no como texto vacío.
    expect(cuerpo.color).toBeNull()
    expect(cuerpo.subcategoria).toBeNull()
    expect(cuerpo.recorte).toBe('recortada')
  })

  it('publica con la foto original si el recorte falla', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })))
    apiConSesion.mockImplementation(async (ruta: string) => {
      if (ruta.endsWith('/fotos')) return { clave: 'k1', url: 'https://r2/x', cabeceras: {} }
      if (ruta.endsWith('/recorte')) throw new Error('sin créditos')
      return { id: 'nueva' }
    })
    expect(await pub.crearPublicacion(datos, [foto()])).toEqual({ id: 'nueva' })
    const [, init] = apiConSesion.mock.calls.at(-1) as [string, RequestInit]
    expect(JSON.parse(init.body as string).recorte).toBeUndefined()
  })

  it('falla con un mensaje claro si el almacenamiento rechaza la foto', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 403 })))
    apiConSesion.mockResolvedValue({ clave: 'k', url: 'https://r2/x', cabeceras: {} })
    await expect(pub.crearPublicacion(datos, [foto()])).rejects.toBeInstanceOf(ErrorFoto)
    expect(apiConSesion).toHaveBeenCalledTimes(1)
  })

  it('distingue el fallo de red al subir al almacenamiento (p. ej. CORS del bucket)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    apiConSesion.mockResolvedValue({ clave: 'k', url: 'https://r2/x', cabeceras: {} })
    const fallo = pub.crearPublicacion(datos, [foto()])
    await expect(fallo).rejects.toBeInstanceOf(ErrorFoto)
    await expect(fallo).rejects.toThrow('almacenamiento')
  })
})

describe('mensajeDeError', () => {
  it.each([
    [new ErrorFoto('foto mala'), 'foto mala'],
    [new ApiError(429, 'x', null), 'muy seguido'],
    [new ApiError(503, 'x', null), 'Las fotos'],
    [new ApiError(401, 'x', null), 'sesión venció'],
    [new ApiError(422, 'Título corto', null), 'Título corto'],
    [new Error('red'), 'No pudimos publicar'],
  ])('traduce %#', (error, esperado) => {
    expect(pub.mensajeDeError(error)).toContain(esperado)
  })
})

describe('mis publicaciones, reportes y actividad', () => {
  it('llama a las rutas de la cuenta', async () => {
    apiConSesion.mockResolvedValue(undefined)
    await pub.misPublicaciones()
    await pub.cambiarSituacion('a b', 'pausada')
    await pub.eliminarPublicacion('a')
    await pub.miActividad()
    await pub.miActividad(3)
    await pub.reportarPublicacion('a', 'fraude', '  mentira ')
    await pub.reportarPublicacion('a', 'otro')
    await pub.reportarUsuario('v 1', 'acoso', '   ')
    const rutas = apiConSesion.mock.calls.map((c) => c[0])
    expect(rutas).toEqual([
      '/api/v1/cuenta/publicaciones',
      '/api/v1/cuenta/publicaciones/a%20b',
      '/api/v1/cuenta/publicaciones/a',
      '/api/v1/cuenta/actividad',
      '/api/v1/cuenta/actividad?pagina=3',
      '/api/v1/publicaciones/a/reportes',
      '/api/v1/publicaciones/a/reportes',
      '/api/v1/vendedores/v%201/reportes',
    ])
    expect(JSON.parse((apiConSesion.mock.calls[5][1] as RequestInit).body as string)).toEqual({ motivo: 'fraude', detalle: 'mentira' })
    expect(JSON.parse((apiConSesion.mock.calls[6][1] as RequestInit).body as string)).toEqual({ motivo: 'otro' })
    // Un texto en blanco cuenta como «sin detalle»
    expect(JSON.parse((apiConSesion.mock.calls[7][1] as RequestInit).body as string)).toEqual({ motivo: 'acoso' })
  })

  it('ofrece cada motivo de reporte una sola vez y termina en «Otro motivo»', () => {
    const valores = pub.MOTIVOS_REPORTE.map((m) => m.valor)
    expect(new Set(valores).size).toBe(valores.length)
    expect(valores).toContain('falsificado')
    expect(valores.at(-1)).toBe('otro')
    const deUsuario = pub.MOTIVOS_REPORTE_USUARIO.map((m) => m.valor)
    expect(new Set(deUsuario).size).toBe(deUsuario.length)
    expect(deUsuario.at(-1)).toBe('otro')
  })
})

describe('autorrellenar con IA', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })))
  })

  it('sube solo la foto principal y pide la sugerencia con sus claves', async () => {
    apiConSesion.mockImplementation(async (ruta: string) =>
      ruta.endsWith('/fotos')
        ? { clave: `clave-${apiConSesion.mock.calls.length}`, url: 'https://r2.test/x', cabeceras: {} }
        : { titulo: 'Bici', descripcion: 'Roja', categoria: 'ciclismo', subcategoria: null },
    )
    const sugerencia = await pub.autorrellenar([foto(), foto(), foto(), foto()])
    expect(sugerencia.titulo).toBe('Bici')
    const pedido = apiConSesion.mock.calls.find(([ruta]) => String(ruta).endsWith('/autorrellenar'))!
    expect(JSON.parse(pedido[1].body as string).claves).toHaveLength(1)
    expect(comprimirFoto).toHaveBeenCalledTimes(1)
  })

  it('una foto ya subida no se sube otra vez al publicar', async () => {
    apiConSesion.mockResolvedValue({ clave: 'unica', url: 'https://r2.test/x', cabeceras: {} })
    const archivo = foto()
    expect(await pub.subirFoto(archivo)).toBe('unica')
    expect(await pub.subirFoto(archivo)).toBe('unica')
    expect(comprimirFoto).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('explica cada fallo sin bloquear', () => {
    expect(pub.mensajeDeAutorrelleno(new ErrorFoto('Foto rota'))).toBe('Foto rota')
    expect(pub.mensajeDeAutorrelleno(new ApiError(503, 'La IA está ocupada.', {}))).toBe('La IA está ocupada.')
    expect(pub.mensajeDeAutorrelleno(new ApiError(401, 'x', {}))).toContain('sesión')
    expect(pub.mensajeDeAutorrelleno(new ApiError(502, 'No pudimos autorrellenar los datos. Complétalos tú.', {}))).toContain('Complétalos')
    expect(pub.mensajeDeAutorrelleno(new Error('red'))).toContain('a mano')
  })
})

describe('editar una publicación', () => {
  const original: pub.Editable = {
    id: 'p1',
    situacion: 'pausada',
    titulo: 'Carpa',
    descripcion: 'Casi nueva',
    estado: 'Como nuevo',
    categoria: 'camping',
    subcategoria: null,
    atributos: { a1: 'Coleman' },
    precio: 100000,
    aceptaOfertas: false,
    precioMinimo: 50000,
    color: null,
    ciudad: 'Cali',
    fotos: [
      { clave: 'vieja1', url: 'https://fotos/vieja1' },
      { clave: 'vieja2', url: 'https://fotos/vieja2' },
    ],
    recorte: 'recorte-viejo',
  }

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })))
  })

  it('la carga desde mis publicaciones', async () => {
    apiConSesion.mockResolvedValue(original)
    expect(await pub.miPublicacion('p 1')).toBe(original)
    expect(apiConSesion).toHaveBeenCalledWith('/api/v1/cuenta/publicaciones/p%201')
  })

  it('arma el borrador con las fotos guardadas y sin precio mínimo si no acepta ofertas', () => {
    const b = pub.borradorDesde(original)
    expect(b.fotos).toEqual([
      { id: 'vieja1', url: 'https://fotos/vieja1', clave: 'vieja1' },
      { id: 'vieja2', url: 'https://fotos/vieja2', clave: 'vieja2' },
    ])
    expect(b.subcategoria).toBe('')
    expect(b.precioMinimo).toBe(0)
    expect(b.color).toBe('')
    expect(pub.borradorDesde({ ...original, color: 'Rojo' }).color).toBe('Rojo')
    expect(pub.borradorDesde({ ...original, aceptaOfertas: true, subcategoria: 's' })).toMatchObject({ precioMinimo: 50000, subcategoria: 's' })
  })

  it('con la misma principal no sube nada y conserva el recorte', async () => {
    apiConSesion.mockResolvedValue(undefined)
    const avance = vi.fn()
    await pub.guardarPublicacion(original, datos, [{ clave: 'vieja1' }], avance)
    expect(apiConSesion).toHaveBeenCalledTimes(1)
    const [ruta, init] = apiConSesion.mock.calls[0] as [string, RequestInit]
    expect(ruta).toBe('/api/v1/cuenta/publicaciones/p1')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body as string)).toMatchObject({ fotos: ['vieja1'], recorte: 'recorte-viejo', subcategoria: null })
    expect(avance).toHaveBeenCalledWith(0, 0)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('sube solo las nuevas, respeta el orden y recorta la principal nueva', async () => {
    let n = 0
    apiConSesion.mockImplementation(async (ruta: string) => {
      if (ruta.endsWith('/fotos')) return { clave: `nueva${++n}`, url: 'https://r2/x', cabeceras: {} }
      if (ruta.endsWith('/recorte')) return { clave: 'recorte-nuevo' }
      return undefined
    })
    const avance = vi.fn()
    await pub.guardarPublicacion(original, datos, [{ archivo: foto() }, { clave: 'vieja2' }, { archivo: foto() }], avance)
    const [, init] = apiConSesion.mock.calls.at(-1) as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({ fotos: ['nueva1', 'vieja2', 'nueva2'], recorte: 'recorte-nuevo' })
    expect(avance).toHaveBeenLastCalledWith(2, 2)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('si una foto guardada pasa a ser la principal, se pide su recorte', async () => {
    apiConSesion.mockImplementation(async (ruta: string) => (ruta.endsWith('/recorte') ? { clave: 'recorte-2' } : undefined))
    await pub.guardarPublicacion({ ...original, recorte: null }, datos, [{ clave: 'vieja2' }, { clave: 'vieja1' }])
    const pedido = apiConSesion.mock.calls.find(([ruta]) => String(ruta).endsWith('/recorte'))!
    expect(JSON.parse(pedido[1].body as string)).toEqual({ clave: 'vieja2' })
    expect(JSON.parse((apiConSesion.mock.calls.at(-1) as [string, RequestInit])[1].body as string).recorte).toBe('recorte-2')
  })

  it('sin recorte previo y con la misma principal no inventa uno', async () => {
    apiConSesion.mockResolvedValue(undefined)
    await pub.guardarPublicacion({ ...original, recorte: null }, datos, [{ clave: 'vieja1' }])
    expect(JSON.parse((apiConSesion.mock.calls.at(-1) as [string, RequestInit])[1].body as string).recorte).toBeUndefined()
  })

  it('registra «Editaste» en la actividad', () => {
    expect(pub.ACCIONES.editar).toBe('Editaste')
  })
})

describe('exitoDe', () => {
  it('cuenta si quedó en revisión, publicada o en pausa', () => {
    expect(pub.exitoDe({ titulo: 'Bici' }, false).encabezado).toBe('¡Recibimos tu artículo!')
    expect(pub.exitoDe({ titulo: 'Bici', situacion: 'revision' }, true).encabezado).toBe('Cambios en revisión')
    expect(pub.exitoDe({ titulo: 'Bici', situacion: 'activa' }, true).texto).toContain('versión nueva')
    expect(pub.exitoDe({ titulo: 'Bici', situacion: 'pausada' }, true).texto).toContain('en pausa')
  })
})

describe('volverTrasEditar', () => {
  it('vuelve a la pantalla de antes de entrar a editar', () => {
    expect(pub.volverTrasEditar({ indice: 2, desdeDetalle: false }, 5, 'revision')).toBe(-4)
    expect(pub.volverTrasEditar({ indice: 1, desdeDetalle: true }, 1, 'activa')).toBe(-1)
  })

  it('sin historial, o si la ficha ya no se ve, va a Mi perfil', () => {
    expect(pub.volverTrasEditar({ indice: 0, desdeDetalle: false }, 3, 'activa')).toBe('/perfil')
    expect(pub.volverTrasEditar({ desdeDetalle: false }, undefined)).toBe('/perfil')
    expect(pub.volverTrasEditar({ indice: 2, desdeDetalle: true }, 3, 'revision')).toBe('/perfil')
  })
})
