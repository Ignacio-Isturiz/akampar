/** Subida directa al almacenamiento de fotos con una URL firmada que entrega el API. */
import { ErrorFoto } from './fotos'
import { apiConSesion } from './sesionApi'

type FotoFirmada = { clave: string; url: string; cabeceras: Record<string, string> }

/** Pide la firma en `rutaFirma`, sube el archivo y devuelve su clave. Las fotos nunca pasan por el API. */
export async function subirConFirma(rutaFirma: string, blob: Blob): Promise<string> {
  const firma = await apiConSesion<FotoFirmada>(rutaFirma, {
    method: 'POST',
    body: JSON.stringify({ tipo: blob.type, tamano: blob.size }),
  })
  let respuesta: Response
  try {
    respuesta = await fetch(firma.url, { method: 'PUT', headers: firma.cabeceras, body: blob })
  } catch {
    // El API sí respondió (acaba de firmar): un fallo de red aquí suele ser el CORS del bucket, no la conexión.
    throw new ErrorFoto('No pudimos subir la foto al almacenamiento. Inténtalo de nuevo en un momento.')
  }
  if (!respuesta.ok) throw new ErrorFoto('No pudimos subir una foto. Revisa tu conexión e inténtalo de nuevo.')
  return firma.clave
}
