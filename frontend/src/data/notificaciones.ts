// Notificaciones de ejemplo mientras no exista el backend. Cuando haya API (y push), esta
// lista se reemplaza por una llamada con `api()` (src/lib/api.ts) sin cambiar la vista.

export type TipoNotificacion = 'mensaje' | 'oferta' | 'favorito' | 'venta' | 'sistema'

export type Notificacion = {
  id: string
  tipo: TipoNotificacion
  titulo: string
  texto: string
  /** Etiqueta de tiempo ya formateada */
  cuando: string
  /** Pantalla a la que lleva al tocarla */
  destino: string
  leida: boolean
  /** Agrupación en la lista */
  grupo: 'Hoy' | 'Esta semana' | 'Antes'
}

export const NOTIFICACIONES: Notificacion[] = [
  { id: 'n1', tipo: 'mensaje', titulo: 'Juan Pérez te escribió', texto: 'Hola, ¿sigue disponible la bicicleta?', cuando: '10:24', destino: '/chat/juan', leida: false, grupo: 'Hoy' },
  { id: 'n2', tipo: 'oferta', titulo: 'Contraoferta recibida', texto: 'Andrés R. te propone un nuevo precio por la mochila.', cuando: '09:02', destino: '/chat/andres', leida: false, grupo: 'Hoy' },
  { id: 'n3', tipo: 'favorito', titulo: 'Bajó de precio', texto: 'Un equipo de tus favoritos ahora cuesta menos.', cuando: 'Ayer', destino: '/favoritos', leida: false, grupo: 'Esta semana' },
  { id: 'n4', tipo: 'venta', titulo: 'Tu venta va en camino', texto: 'El comprador ya tiene los datos del envío.', cuando: 'Lun', destino: '/perfil/operaciones', leida: true, grupo: 'Esta semana' },
  { id: 'n5', tipo: 'sistema', titulo: 'Bienvenido a Akampar', texto: 'Publica tu primer equipo y dale una segunda vida.', cuando: '28 feb', destino: '/publicar', leida: true, grupo: 'Antes' },
]

export const GRUPOS: Notificacion['grupo'][] = ['Hoy', 'Esta semana', 'Antes']
