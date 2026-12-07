import { afterEach, describe, expect, it, vi } from 'vitest'
import { comprimirFoto, cuadroCentrado, ErrorFoto, escalar, fotoDePerfil, LADO_PERFIL, MAX_BYTES, MAX_LADO } from './fotos'

afterEach(() => vi.restoreAllMocks())

describe('escalar', () => {
  it('reduce al lado máximo conservando la proporción', () => {
    expect(escalar(4000, 3000)).toEqual({ ancho: MAX_LADO, alto: 1200 })
    expect(escalar(3000, 4000)).toEqual({ ancho: 1200, alto: MAX_LADO })
  })
  it('nunca agranda', () => {
    expect(escalar(800, 600)).toEqual({ ancho: 800, alto: 600 })
  })
  it('deja al menos un píxel', () => {
    expect(escalar(10000, 1).alto).toBe(1)
  })
})

function simular(blobs: (Blob | null)[]) {
  const imagen = { width: 4000, height: 3000, close: vi.fn() }
  vi.stubGlobal('createImageBitmap', vi.fn(async () => imagen))
  const dibujar = vi.fn()
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: dibujar }),
    toBlob: (cb: (b: Blob | null) => void) => cb(blobs.shift() ?? null),
  }
  vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLElement)
  return { imagen, canvas, dibujar }
}

describe('comprimirFoto', () => {
  const archivo = new File(['x'], 'f.jpg', { type: 'image/jpeg' })

  it('reduce y entrega WebP', async () => {
    const { imagen, canvas } = simular([new Blob(['w'], { type: 'image/webp' })])
    const blob = await comprimirFoto(archivo)
    expect(blob.type).toBe('image/webp')
    expect(canvas.width).toBe(MAX_LADO)
    expect(canvas.height).toBe(1200)
    expect(imagen.close).toHaveBeenCalled()
  })

  it('usa JPEG si el navegador no sabe WebP', async () => {
    simular([new Blob(['p'], { type: 'image/png' }), new Blob(['j'], { type: 'image/jpeg' })])
    expect((await comprimirFoto(archivo)).type).toBe('image/jpeg')
  })

  it('rechaza lo que no se puede leer', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('mala'))))
    await expect(comprimirFoto(archivo)).rejects.toBeInstanceOf(ErrorFoto)
  })

  it('rechaza si no se pudo generar o pesa demasiado', async () => {
    simular([null])
    await expect(comprimirFoto(archivo)).rejects.toThrow('pesada')
    const grande = new Blob(['g'], { type: 'image/webp' })
    Object.defineProperty(grande, 'size', { value: MAX_BYTES + 1 })
    simular([grande])
    await expect(comprimirFoto(archivo)).rejects.toThrow('pesada')
  })
})

describe('foto de perfil', () => {
  const archivo = new File(['x'], 'f.jpg', { type: 'image/jpeg' })

  it('toma el cuadrado más grande centrado', () => {
    expect(cuadroCentrado(4000, 3000)).toEqual({ x: 500, y: 0, lado: 3000 })
    expect(cuadroCentrado(3000, 4000)).toEqual({ x: 0, y: 500, lado: 3000 })
    expect(cuadroCentrado(300, 300)).toEqual({ x: 0, y: 0, lado: 300 })
  })

  it('recorta en cuadrado y reduce al lado de perfil', async () => {
    const { canvas, dibujar, imagen } = simular([new Blob(['w'], { type: 'image/webp' })])
    const blob = await fotoDePerfil(archivo)
    expect(blob.type).toBe('image/webp')
    expect([canvas.width, canvas.height]).toEqual([LADO_PERFIL, LADO_PERFIL])
    expect(dibujar).toHaveBeenCalledWith(imagen, 500, 0, 3000, 3000, 0, 0, LADO_PERFIL, LADO_PERFIL)
  })

  it('no agranda una foto pequeña', async () => {
    const { canvas } = simular([new Blob(['w'], { type: 'image/webp' })])
    vi.mocked(createImageBitmap).mockResolvedValueOnce({ width: 200, height: 300, close: vi.fn() } as unknown as ImageBitmap)
    await fotoDePerfil(archivo)
    expect(canvas.width).toBe(200)
  })

  it('rechaza lo que no se puede leer', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('mala'))))
    await expect(fotoDePerfil(archivo)).rejects.toBeInstanceOf(ErrorFoto)
  })
})
