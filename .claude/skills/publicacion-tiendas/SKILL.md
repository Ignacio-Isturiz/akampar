---
name: publicacion-tiendas
description: "Requisitos para publicar AKAMPAR en la web, App Store (Apple) y Google Play. Úsala SIEMPRE al crear o cambiar registro/login, cuentas de usuario, pagos, chat o contenido de usuarios (publicaciones, fotos, reseñas), permisos nativos (cámara, ubicación, notificaciones), datos personales, analítica/SDKs de terceros, íconos/splash/nombre/versión de la app, SEO o páginas legales; y antes de preparar cualquier build de release."
---

# Publicación: web, App Store y Google Play

AKAMPAR es un marketplace (compra-venta entre personas, Colombia) hecho con React + Vite +
Capacitor. Cada funcionalidad debe nacer cumpliendo estas reglas: es mucho más caro arreglarlo
cuando una tienda rechaza la app. El estado de cada punto está en `PUBLICACION.md` (raíz), con
tres listas (Web `W-`, Google Play `P-`, App Store `I-`). Esta skill explica el *porqué* y el
*cómo*; el checklist dice *qué falta*. Si una regla de aquí no tiene fila en el checklist,
añádela con su ID y disparadores.

> Las políticas cambian. Fechas y niveles de API revisados en nov-2026. Antes de un envío real,
> confirma en las fuentes oficiales (al final) y actualiza esta skill si algo cambió.

## 1. Bloqueantes de las dos tiendas (rechazo seguro si faltan)

### Cuentas y datos
- **Eliminar cuenta dentro de la app** (Apple 5.1.1(v), Google Play "Account deletion"): botón
  en Perfil → Ajustes que borre la cuenta y sus datos (publicaciones, fotos, mensajes, reseñas),
  no solo desactivarla. Google además exige **una URL web** para pedir el borrado sin instalar
  la app. Lo que se deba conservar por ley (facturación) se explica en la política de privacidad.
- **Política de privacidad** pública por URL (en la web: `/privacidad`) y enlazada dentro de la
  app (registro y Ajustes). Debe coincidir con lo que realmente se recoge.
- **Términos y condiciones** (`/terminos`) aceptados en el registro.
- **Login social**: si se ofrece Google/Facebook, Apple exige además una opción de login que
  limite datos y oculte el correo → en la práctica, **Iniciar sesión con Apple** en iOS (4.8).
- **No pedir datos que no se usan**. Cada dato pedido debe justificarse en la política y en
  los formularios de las tiendas (Data safety / App Privacy).

### Contenido generado por usuarios (publicaciones, fotos, chat, reseñas) — Apple 1.2, Google UGC
Obligatorio antes de abrir publicaciones o chat:
- **Reportar** cualquier publicación, mensaje o usuario, desde el propio contenido.
- **Bloquear** usuarios (dejan de ver/contactar).
- **Moderación**: filtro de contenido inaceptable (palabras, imágenes) + cola de revisión de
  reportes con respuesta oportuna (backend + panel admin).
- **Términos con tolerancia cero** a contenido abusivo, aceptados en el registro.
- Contacto de soporte visible en la app.
- Prohibidos en el catálogo: armas, drogas, productos ilegales o falsificados → filtrar.

### Pagos
- Venta de **bienes físicos** entre usuarios → se paga con pasarela externa (Wompi, Mercado
  Pago, PayU…), **no** con compras in-app de Apple/Google (Apple 3.1.3(e), Google Payments
  policy). Correcto y permitido.
- Si algún día se vende algo **digital dentro de la app** (destacar publicaciones, suscripción
  premium, créditos) → en iOS y Android debe ir por compras in-app (StoreKit / Play Billing).
  Avísalo antes de diseñar esa función: cambia precios, comisiones y arquitectura.

### Funcionalidad mínima (Apple 4.2) — riesgo principal de una app Capacitor
Apple rechaza "una web metida en una app". La app debe sentirse nativa:
- Navegación inferior propia, sin barras ni enlaces del sitio web, sin enlaces que abran
  el navegador para funciones principales, sin "descarga nuestra app" ni banners de cookies web.
- Usar capacidades nativas con sentido: cámara/galería para fotos del producto, notificaciones
  push de mensajes y ofertas, compartir nativo, háptica.
- Funcionar sin conexión con mensajes claros (no pantalla en blanco). Splash e íconos propios.
- Todo debe funcionar en la revisión: si requiere login, entregar **cuenta demo** a Apple/Google.

### Permisos nativos
- Pedir cada permiso **en el momento de usarlo**, con una pantalla previa que explique por qué.
- iOS: texto en español en `Info.plist` para cada uno (`NSCameraUsageDescription`,
  `NSPhotoLibraryUsageDescription`, `NSLocationWhenInUseUsageDescription`…), concreto
  ("Para tomar fotos del artículo que vas a vender"). Sin texto → crash y rechazo.
- Android: declarar en `AndroidManifest.xml` solo lo necesario. Nada de
  `ACCESS_BACKGROUND_LOCATION`, `READ_EXTERNAL_STORAGE` amplio ni `QUERY_ALL_PACKAGES` sin
  justificación (usar el selector de fotos del sistema).
- La app debe seguir funcionando si el usuario niega el permiso.

### Privacidad y SDKs
- **iOS Privacy Manifest** `ios/App/App/PrivacyInfo.xcprivacy`: declarar datos recogidos y las
  "required reason APIs" (p. ej. `UserDefaults`, que usa Capacitor Preferences). Cada SDK de
  terceros debe traer el suyo.
- **App Tracking Transparency**: si se rastrea entre apps/webs (publicidad, Meta/Google Ads SDK),
  mostrar el aviso ATT antes. Sin rastreo → no usar IDFA/AAID.
- Formularios de tiendas: **App Privacy** (Apple) y **Data safety** (Google) deben reflejar
  exactamente lo que hacen la app y sus SDKs.
- Ley 1581 de 2012 (Colombia): autorización expresa para tratar datos, finalidad informada,
  canal para consultas/reclamos y supresión.

## 2. Requisitos técnicos por tienda

### Google Play
- **targetSdk ≥ 36** (Android 16) para apps nuevas y actualizaciones desde el 31-ago-2026
  (hoy `android/variables.gradle` tiene 37 ✔). Revisarlo cada año.
- Publicar **AAB** (`./gradlew bundleRelease`), firmado; usar **Play App Signing**. La keystore
  de subida NUNCA va al repositorio (está en `.gitignore`); guardarla con respaldo.
- `versionCode` entero que **sube en cada envío**; `versionName` legible (1.0.0).
- Cuentas personales nuevas: **prueba cerrada con ≥ 12 testers durante 14 días** antes de
  pedir producción. Planificarlo con tiempo.
- Ficha: ícono 512×512, gráfico destacado 1024×500, ≥ 2 capturas, descripción corta/larga en
  español, cuestionario de **clasificación de contenido**, público objetivo (no niños), Data
  safety, URL de privacidad, URL de borrado de cuenta.
- Íconos adaptativos (`mipmap-anydpi-v26`) y edge-to-edge correcto (Android 15+ dibuja bajo
  las barras del sistema → respetar `safe-area-inset`).

### App Store (Apple)
- Compilar con **Xcode 26 / SDK iOS 26** o posterior (obligatorio desde el 28-abr-2026). Se
  necesita un Mac (propio, en la nube o CI tipo Codemagic / GitHub Actions macOS / Ionic Appflow).
  Deployment target actual: iOS 16.
- Apple Developer Program (99 USD/año). Para empresa: número D-U-N-S.
- `CFBundleShortVersionString` (1.0.0) y `CFBundleVersion` que **sube en cada build**.
- Íconos: 1024×1024 sin transparencia ni esquinas redondeadas; launch screen propio.
- Ficha: capturas de iPhone 6,9" (y iPad si es compatible; si no, desactivar iPad), subtítulo,
  palabras clave, URL de soporte, URL de privacidad, **cuestionario de edad** (sistema nuevo
  13+/16+/18+), App Privacy, notas para el revisor + cuenta demo.
- Pruebas con **TestFlight** antes de enviar.
- Si hay enlaces universales: `apple-app-site-association` en la web.

## 3. Web (publicación y calidad)

- **HTTPS** obligatorio; redirigir HTTP → HTTPS. API de producción también en HTTPS.
- **Cabeceras de seguridad** en nginx: `Content-Security-Policy`, `Strict-Transport-Security`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`,
  `frame-ancestors`. Caché larga para `/assets/*` con hash, sin caché para `index.html`.
- **SEO**: `<html lang="es-CO">`, `<title>` y `meta description` por página, Open Graph y
  Twitter Card para compartir publicaciones, URLs limpias, `robots.txt`, `sitemap.xml`,
  canonical, datos estructurados `Product`/`Offer` en las publicaciones. Las páginas de
  producto deben ser indexables (prerender/SSR para web; el build móvil sigue siendo SPA).
- **Rendimiento** (Core Web Vitals): LCP < 2,5 s, INP < 200 ms, CLS < 0,1. Imágenes en
  WebP/AVIF con tamaño definido y `loading="lazy"`, división de código por ruta.
- **Accesibilidad WCAG 2.2 AA**: contraste ≥ 4.5:1, etiquetas en formularios, `alt` en
  imágenes, navegación con teclado, foco visible, objetivos táctiles ≥ 24px (44px en móvil).
- **PWA básica**: `manifest.webmanifest`, íconos, `theme-color`, favicon propio.
- **Legal**: privacidad, términos, aviso de cookies solo si hay cookies no esenciales
  (analítica/publicidad) — y ese banner NO se muestra en la app nativa.
- Página 404 propia y página de estado/errores amigables.

## 4. Cómo aplicarla al escribir código

1. Antes de implementar una función, revisa qué secciones de arriba toca y cúmplelas en la
   misma tarea (p. ej. "crear chat" incluye reportar y bloquear; "subir fotos" incluye permisos
   y textos de `Info.plist`).
2. Si un requisito no se puede cumplir ahora, no lo ignores: añádelo como pendiente en
   `PUBLICACION.md` y menciónalo en el resumen.
3. Nunca subas a git keystores, certificados, `.p8`, `google-services.json` con claves
   privadas ni contraseñas de firma.

## Fuentes oficiales

- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple, requisitos de SDK: https://developer.apple.com/news/upcoming-requirements/
- Apple, borrado de cuenta: https://developer.apple.com/support/offering-account-deletion-in-your-app
- Google Play, target API: https://developer.android.com/google/play/requirements/target-sdk
- Google Play, políticas: https://play.google.com/about/developer-content-policy/
- Capacitor, privacy manifest iOS: https://capacitorjs.com/docs/ios/privacy-manifest
