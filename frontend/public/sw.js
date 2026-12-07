// Service worker de Akampar (solo web/PWA; la app de las tiendas no lo registra).
// Con él, Chrome instala la app de verdad (sin barra del navegador) y abre sin conexión:
// - Pantallas: primero la red; sin conexión, la última versión guardada de la app.
// - /assets/: archivos con hash, se guardan la primera vez y no cambian nunca.
// - El API (/api/) y otros dominios no pasan por aquí: siempre van a la red.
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
