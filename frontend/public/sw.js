// Service worker de Akampar (solo web/PWA; la app de las tiendas no lo registra).
// Con él, Chrome instala la app de verdad (sin barra del navegador) y abre sin conexión:
// - Pantallas: primero la red; sin conexión, la última versión guardada de la app.
// - /assets/: archivos con hash, se guardan la primera vez y no cambian nunca.
// - El API (/api/) y otros dominios no pasan por aquí: siempre van a la red.
// - También pinta las notificaciones push y abre la pantalla que indican.
const VERSION = 'akampar-v1'
const INICIO = '/'

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSION).then((cache) => cache.add(INICIO)))
  self.skipWaiting()
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (evento) => {
  const { request } = evento
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    evento.respondWith(
      fetch(request)
        .then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone()
            caches.open(VERSION).then((cache) => cache.put(INICIO, copia))
          }
          return respuesta
        })
        .catch(() => caches.match(INICIO).then((guardada) => guardada || Response.error())),
    )
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    evento.respondWith(
      caches.match(request).then(
        (guardada) =>
          guardada ||
          fetch(request).then((respuesta) => {
            if (respuesta.ok) {
              const copia = respuesta.clone()
              caches.open(VERSION).then((cache) => cache.put(request, copia))
            }
            return respuesta
          }),
      ),
    )
  }
})

// Notificaciones push: el backend manda { title, body, url } (backend/app/notificaciones).
self.addEventListener('push', (evento) => {
  let datos = {}
  try {
    datos = evento.data ? evento.data.json() : {}
  } catch {
    datos = { body: evento.data.text() }
  }
  evento.waitUntil(
    Promise.all([
      self.registration.showNotification(datos.title || 'Akampar', {
        body: datos.body || '',
        icon: '/icon-192.png',
        data: { url: datos.url || '/notificaciones' },
      }),
      // Las pantallas abiertas actualizan la campana y la lista.
      self.clients.matchAll({ type: 'window' }).then((abiertas) => abiertas.forEach((c) => c.postMessage({ tipo: 'aviso' }))),
    ]),
  )
})

// Al tocarla: trae la app al frente (o la abre) en la pantalla indicada. Solo direcciones propias.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  let destino = new URL(evento.notification.data?.url || '/notificaciones', self.location.origin)
  if (destino.origin !== self.location.origin) destino = new URL(INICIO, self.location.origin)
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((abiertas) => {
      const abierta = abiertas.find((c) => new URL(c.url).origin === self.location.origin)
      if (!abierta) return self.clients.openWindow(destino.href)
      // La app abierta navega sola (`lib/avisos.ts`): recargarla perdería, p. ej., un borrador.
      return abierta
        .focus()
        .then((c) => c.postMessage({ tipo: 'abrir', ruta: destino.pathname + destino.search }))
        .catch(() => self.clients.openWindow(destino.href))
    }),
  )
})
