/**
 * Preparación de fotos antes de subirlas: se reducen a un máximo de 1600 px y se pasan a WebP.
 * Una foto de teléfono pesa 3-8 MB; así queda en ~200 KB, sube rápido con datos móviles y carga al instante.
 */

export const MAX_LADO = 1600
export const MAX_BYTES = 5 * 1024 * 1024
const CALIDAD = 0.82

export class ErrorFoto extends Error {
  constructor(mensaje: string) {
    super(mensaje)
    this.name = 'ErrorFoto'
  }
}

/** Tamaño final conservando la proporción; nunca agranda. */
export function escalar(ancho: number, alto: number, max = MAX_LADO): { ancho: number; alto: number } {
  const factor = Math.min(1, max / Math.max(ancho, alto))
  return { ancho: Math.max(1, Math.round(ancho * factor)), alto: Math.max(1, Math.round(alto * factor)) }
}

function aBlob(canvas: HTMLCanvasElement, tipo: string): Promise<Blob | null> {
  return new Promise((resolver) => canvas.toBlob(resolver, tipo, CALIDAD))
}

export async function comprimirFoto(archivo: File): Promise<Blob> {
  let imagen: ImageBitmap
  try {
    // `from-image` respeta la orientación EXIF: las fotos del teléfono no salen giradas.
    imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    throw new ErrorFoto('No pudimos leer esa foto. Prueba con otra en formato JPG, PNG o WebP.')
  }
  const { ancho, alto } = escalar(imagen.width, imagen.height)
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  canvas.getContext('2d')?.drawImage(imagen, 0, 0, ancho, alto)
  imagen.close()
  // Safari antiguo no sabe WebP y devuelve PNG: entonces se usa JPEG, que sí comprime.
  let blob = await aBlob(canvas, 'image/webp')
  if (blob && blob.type !== 'image/webp') blob = await aBlob(canvas, 'image/jpeg')
  if (!blob || blob.size > MAX_BYTES) throw new ErrorFoto('La foto es demasiado pesada. Prueba con otra.')
  return blob
}
