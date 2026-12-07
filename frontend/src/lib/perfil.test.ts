import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { ErrorFoto } from './fotos'
import { cambiarFotoPerfil, editarPerfil, iniciales, mensajeDeFoto, quitarFotoPerfil } from './perfil'

const { apiConSesion, fotoDePerfil } = vi.hoisted(() => ({ apiConSesion: vi.fn(), fotoDePerfil: vi.fn() }))
vi.mock('./sesionApi', async (original) => ({ ...(await original<typeof import('./sesionApi')>()), apiConSesion }))
vi.mock('./fotos', async (original) => ({ ...(await original<typeof import('./fotos')>()), fotoDePerfil }))

const delApi = { id: 'u1', nombre: 'Ana', correo: 'ana@correo.com', telefono: null, ciudad: 'cali', proveedor: 'correo', foto: null }
const cuerpo = (n = -1) => JSON.parse((apiConSesion.mock.calls.at(n) as [string, RequestInit])[1].body as string)

beforeEach(() => {
  vi.clearAllMocks()
  fotoDePerfil.mockResolvedValue(new Blob(['w'], { type: 'image/webp' }))
})

describe('editarPerfil', () => {
  it('envía los datos limpios y devuelve el usuario sin nulls', async () => {
    apiConSesion.mockResolvedValue(delApi)
    const usuario = await editarPerfil({ nombre: ' Ana ', ciudad: 'cali', telefono: '3001234567' })
    expect(apiConSesion).toHaveBeenCalledWith('/api/v1/cuenta', expect.objectContaining({ method: 'PATCH' }))
    expect(cuerpo()).toEqual({ nombre: 'Ana', ciudad: 'cali', telefono: '3001234567' })
    expect(usuario).toEqual({ ...delApi, telefono: undefined, foto: undefined })
  })

  it('manda el celular cuando lo hay', async () => {
    apiConSesion.mockResolvedValue({ ...delApi, telefono: '3001234567' })
    expect((await editarPerfil({ nombre: 'Ana', ciudad: 'cali', telefono: '3001234567' })).telefono).toBe('3001234567')
    expect(cuerpo().telefono).toBe('3001234567')
  })
})

describe('foto de perfil', () => {
  it('recorta, sube con URL firmada y la deja como foto', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })))
    apiConSesion.mockImplementation(async (ruta: string) =>
      ruta.endsWith('/firma') ? { clave: 'perfiles/u1/a.webp', url: 'https://r2.test/x', cabeceras: {} } : { ...delApi, foto: 'https://fotos/a.webp' },
    )
    const usuario = await cambiarFotoPerfil(new File(['x'], 'yo.jpg'))
    expect(usuario.foto).toBe('https://fotos/a.webp')
    expect(fotoDePerfil).toHaveBeenCalledTimes(1)
    expect(apiConSesion.mock.calls.map(([ruta]) => ruta)).toEqual(['/api/v1/cuenta/foto/firma', '/api/v1/cuenta/foto'])
    expect(cuerpo()).toEqual({ clave: 'perfiles/u1/a.webp' })
  })

  it('no guarda nada si la subida falla', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 403 })))
    apiConSesion.mockResolvedValue({ clave: 'k', url: 'https://r2.test/x', cabeceras: {} })
    await expect(cambiarFotoPerfil(new File(['x'], 'yo.jpg'))).rejects.toBeInstanceOf(ErrorFoto)
    expect(apiConSesion).toHaveBeenCalledTimes(1)
  })

  it('quita la foto', async () => {
    apiConSesion.mockResolvedValue(delApi)
    expect((await quitarFotoPerfil()).foto).toBeUndefined()
    expect(apiConSesion).toHaveBeenCalledWith('/api/v1/cuenta/foto', { method: 'DELETE' })
  })
})

describe('textos', () => {
  it('saca hasta dos iniciales', () => {
    expect(iniciales('ana maría pérez')).toBe('AM')
    expect(iniciales('  Luis ')).toBe('L')
  })

  it('explica los fallos de la foto', () => {
    expect(mensajeDeFoto(new ErrorFoto('Muy pesada'))).toBe('Muy pesada')
    expect(mensajeDeFoto(new ApiError(503, 'x', {}))).toContain('no están disponibles')
    expect(mensajeDeFoto(new ApiError(422, 'Esa foto no es válida.', {}))).toBe('Esa foto no es válida.')
  })
})
