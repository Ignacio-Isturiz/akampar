import { CONTACT_EMAIL } from './config'

/** Preguntas frecuentes: se muestran en la landing y como datos estructurados FAQPage. */
export const FAQ = [
  {
    p: '¿Puedo negociar el precio?',
    r: 'Sí. Si el vendedor acepta ofertas, propones tu precio desde el chat y él puede aceptarlo o hacerte una contraoferta.',
  },
  {
    p: '¿Cómo sé que el vendedor es confiable?',
    r: 'Cada perfil confirma su teléfono y su correo antes de publicar, y muestra sus reseñas, ventas y compras. Lee las calificaciones antes de cerrar el trato.',
  },
  {
    p: '¿Cómo se entrega lo que compro?',
    r: 'Siempre en persona: acuerdas el encuentro por el chat, revisas el artículo y confirmas escaneando el código del vendedor. En cada publicación solo ves la zona aproximada.',
  },
  {
    p: '¿Qué pasa con las fotos que subo?',
    r: 'Las usamos solo para mostrar tu publicación. Akampar recorta el producto y le pone un fondo de catálogo; puedes borrar tus fotos cuando quieras al eliminar la publicación o tu cuenta.',
  },
  {
    p: '¿Cuánto cuesta usar Akampar?',
    r: `Crear tu cuenta, publicar, buscar y negociar es gratis. Si más adelante ofrecemos algún servicio opcional de pago, verás el precio antes de aceptarlo. Dudas: ${CONTACT_EMAIL}.`,
  },
]
