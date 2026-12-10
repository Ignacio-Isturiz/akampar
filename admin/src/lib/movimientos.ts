/** Convierte cada registro en una frase: «Ana suspendió la cuenta de Beto Ruiz». */
import type { Movimiento } from './publicaciones'
import { formatoFecha } from './usuarios'

type Objeto = 'cuenta' | 'cosa' | 'ninguno'
type Tipo = 'Cuentas' | 'Publicaciones' | 'Reportes' | 'Categorías' | 'Acceso'

const ACCIONES: Record<string, [tipo: Tipo, verbo: string, objeto?: Objeto]> = {
  // Equipo
  ingreso: ['Acceso', 'entró al panel', 'ninguno'],
  crear_soporte: ['Cuentas', 'creó la cuenta de soporte de', 'cuenta'],
  nombrar_admin: ['Cuentas', 'nombró administrador a', 'cuenta'],
  quitar_admin: ['Cuentas', 'quitó el rol de administrador a', 'cuenta'],
  nombrar_admin_consola: ['Cuentas', 'nombró administrador a', 'cuenta'],
  quitar_admin_consola: ['Cuentas', 'quitó el rol de administrador a', 'cuenta'],
  suspender_usuario: ['Cuentas', 'suspendió la cuenta de', 'cuenta'],
  reactivar_usuario: ['Cuentas', 'reactivó la cuenta de', 'cuenta'],
  eliminar_usuario: ['Cuentas', 'eliminó una cuenta', 'ninguno'],
  quitar_foto_perfil: ['Cuentas', 'quitó la foto de perfil de', 'cuenta'],
  aprobar_publicacion: ['Publicaciones', 'aprobó la publicación'],
  rechazar_publicacion: ['Publicaciones', 'rechazó la publicación'],
  ocultar_publicacion: ['Publicaciones', 'ocultó la publicación'],
  mostrar_publicacion: ['Publicaciones', 'volvió a mostrar la publicación'],
  editar_publicacion: ['Publicaciones', 'editó la publicación'],
  eliminar_publicacion: ['Publicaciones', 'eliminó la publicación'],
  reporte_descartado: ['Reportes', 'descartó un reporte sobre'],
  reporte_oculta: ['Reportes', 'atendió un reporte y ocultó'],
  reporte_suspendido: ['Reportes', 'atendió un reporte y suspendió a quien publicó'],
  ver_conversacion: ['Reportes', 'leyó el chat reportado de'],
  ocultar_resena: ['Reportes', 'ocultó el comentario de una'],
  crear_categoria: ['Categorías', 'creó la categoría'],
  editar_categoria: ['Categorías', 'editó la categoría'],
  eliminar_categoria: ['Categorías', 'eliminó la categoría'],
  crear_atributo: ['Categorías', 'creó el atributo'],
  editar_atributo: ['Categorías', 'editó el atributo'],
  eliminar_atributo: ['Categorías', 'eliminó el atributo'],
  // Usuarios de la app
  publicar: ['Publicaciones', 'publicó'],
  pausar: ['Publicaciones', 'pausó'],
  reactivar: ['Publicaciones', 'reactivó'],
  marcar_vendida: ['Publicaciones', 'marcó como vendida'],
  eliminar: ['Publicaciones', 'eliminó'],
  editar: ['Publicaciones', 'editó'],
}

export type Frase = { quien: string; hizo: string; sobre: string; tipo: Tipo | null }

function afectado(titulo: string, objeto: Objeto): string {
  if (objeto === 'ninguno') return ''
  if (objeto === 'cuenta') return titulo || 'alguien que ya no tiene cuenta'
  return titulo ? `«${titulo}»` : '(ya no existe)'
}

export function frase({ accion, titulo, usuario }: Movimiento): Frase {
  const [tipo, hizo, objeto = 'cosa'] = ACCIONES[accion] ?? [null, accion.replaceAll('_', ' ')]
  const quien = accion.endsWith('_consola') ? 'El servidor (consola)' : (usuario ?? 'Una cuenta eliminada')
  return { quien, hizo, sobre: afectado(titulo, objeto), tipo }
}

const HORA = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' })

export const hora = (iso: string) => HORA.format(new Date(iso))

export function dia(iso: string, hoy = new Date()): string {
  const fecha = new Date(iso).toDateString()
  const ayer = new Date(hoy)
  ayer.setDate(hoy.getDate() - 1)
  if (fecha === hoy.toDateString()) return 'Hoy'
  return fecha === ayer.toDateString() ? 'Ayer' : formatoFecha(iso)
}

/** Agrupa por día una lista que ya viene de lo más reciente a lo más antiguo. */
export function porDia(movimientos: Movimiento[], hoy = new Date()): [string, Movimiento[]][] {
  const grupos: [string, Movimiento[]][] = []
  for (const m of movimientos) {
    const nombre = dia(m.creadaEn, hoy)
    const ultimo = grupos.at(-1)
    if (ultimo?.[0] === nombre) ultimo[1].push(m)
    else grupos.push([nombre, [m]])
  }
  return grupos
}
