# Despliegue gratuito (demo para el cliente)

| Pieza | Servicio | Carpeta |
|---|---|---|
| Landing | Vercel (proyecto 1) | `landing/` |
| App web | Vercel (proyecto 2) | `frontend/` |
| Panel admin | Vercel (proyecto 3) | `admin/` |
| API | Render (Web Service gratis) | `backend/` (`render.yaml`) |
| Base de datos | Neon (PostgreSQL) | — |
| Fotos de usuarios | Cloudflare R2 | bucket público; el navegador sube directo con URL firmada |

Las imágenes de categorías, banners e íconos viajan dentro del build del frontend
(`frontend/src/assets/img`) y las sirve el CDN de Vercel. Las fotos de los productos viven solo en R2.

Las webs llaman a `/api/...` en su propio dominio y Vercel lo reenvía a Render
(`vercel.json`). Por eso no hay CORS que configurar y la cookie de sesión (`SameSite=Strict`) funciona.

## 1. Neon (base de datos)

1. Crea un proyecto en neon.com (región cercana a la de Render, p. ej. AWS US East 2 (Ohio)).
2. Copia la **connection string** (pooled, con `?sslmode=require`). Esa es `DATABASE_URL`.
3. No hay que crear tablas: el API ejecuta `alembic upgrade head` en cada arranque
   (crea el esquema y siembra las categorías).

## 2. Render (API)

1. Render → New → **Blueprint** → elige este repo (lee `render.yaml`).
2. Completa las variables marcadas `sync: false`:
   - `DATABASE_URL`: la de Neon.
   - `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`: ver «Correo» abajo.
3. `JWT_SECRET` y `CODE_SECRET` se generan solas.
4. Cuando termine, abre `https://<servicio>.onrender.com/api/health` → `{"status":"ok","database":"ok"}`.
5. Si Render no te da el nombre `akampar-api`, cambia `akampar-api.onrender.com` en los
   `vercel.json` de `frontend/` y `admin/` por tu URL real.

**Correo.** Render gratis bloquea los puertos SMTP 25, 465 y 587, así que Gmail no funciona ahí.
Probado: Gmail por el 587 falla desde Render gratis (`OSError`). `render.yaml` usa Brevo por el puerto 2525 (plan gratis, 300 correos/día): crea cuenta en brevo.com,
valida un remitente, y en SMTP & API toma el *login* (`SMTP_USER`) y una clave SMTP (`SMTP_PASSWORD`).
`MAIL_FROM` es el remitente validado. El API no arranca en producción sin SMTP.

**Limitaciones del plan gratis:** el servicio se duerme tras 15 min sin tráfico (la primera petición
tarda ~50 s) y no hay Shell. Antes de enseñárselo al cliente, abre `/api/health` para despertarlo.

## 3. Vercel (3 proyectos desde el mismo repo)

Add New → Project → importa el repo tres veces, cambiando **Root Directory**:

| Proyecto | Root Directory | Variables de entorno |
|---|---|---|
| landing | `landing` | `VITE_APP_URL` = URL de la app web; `VITE_SITE_URL` = URL de la landing |
| app | `frontend` | — |
| admin | `admin` | — |

Framework: Vite (se detecta). Los `vercel.json` ya traen el reenvío al API y el fallback de la SPA.
Tras el primer despliegue, vuelve a desplegar la landing con las URLs finales en sus variables.

## 4. Primer administrador

Render gratis no tiene Shell, así que créalo desde tu PC apuntando a Neon:

```powershell
cd backend
$env:DATABASE_URL = "<la URL de Neon>"
.venv\Scripts\python -m app.admin_cli crear correo@dominio.com "Nombre Apellido"
```

## 5. Cloudflare R2 (fotos de las publicaciones)

1. **Crear el bucket**: Cloudflare → R2 → *Create bucket* (p. ej. `akampar-fotos`).
2. **Acceso público**: en el bucket → *Settings* → *Public access* → activar el dominio `r2.dev`
   (o conectar un dominio propio, mejor para producción). Copia la URL pública, p. ej. `https://pub-xxxx.r2.dev`.
3. **Credenciales S3**: R2 → *Manage API tokens* → *Create API token* con permiso *Object Read & Write*
   limitado a ese bucket. Guarda *Access Key ID*, *Secret Access Key* y tu *Account ID*.
4. **CORS del bucket** (Settings → CORS policy). El navegador sube con `PUT` directo, así que el bucket debe permitirlo
   desde los orígenes de la app (y `https://localhost` / `capacitor://localhost` para la app móvil).
   **Sin esta regla nada se puede publicar** (ni el autorrelleno con IA): el API firma la subida (`POST /fotos` → 201)
   pero el navegador bloquea el `PUT` a R2 y la app dice «No pudimos subir la foto al almacenamiento». Regla:

```json
[
  {
    "AllowedOrigins": ["https://akampar.vercel.app", "https://localhost", "capacitor://localhost", "http://localhost:5173"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

5. **Variables en Render** (servicio `akampar-api` → Environment): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` y `R2_PUBLIC_URL` (la URL del paso 2, sin `/` final).
   Sin ellas el API responde 503 al pedir subir fotos, y el resto sigue funcionando.
6. Aplicar la migración nueva (`0005_publicaciones`): se ejecuta sola al desplegar el API.

Plan gratis de R2: 10 GB y sin costo de salida; las fotos se comprimen a WebP (~200 KB) antes de subir.

## 6. Recorte del fondo (poof.bg)

La foto principal de cada publicación se recorta automáticamente y la tarjeta la pinta sobre una de las dos
bandas de color de la app (verde o naranja, fija por categoría). La galería del detalle conserva las fotos originales.

remove.bg cerró su API el 1-dic-2026. Usamos poof.bg (documentación: <https://docs.poof.bg>), cuya API es casi idéntica.

1. Crea una cuenta en <https://dash.poof.bg> (correo, Google o GitHub; sin tarjeta) y copia tu API key (empieza por `pk_`).
2. En Render → `akampar-api` → **Environment** añade `POOF_API_KEY`. Sin ella todo funciona igual, con la foto original.
3. **Costo:** 1 crédito por foto. El plan gratis da 100 créditos al mes y 4 peticiones por minuto; el plan Pro (USD 9/mes)
   da 2.000 créditos y 12 por minuto. Cuando se acaban los créditos o se pasa el límite por minuto, esa publicación sale
   con la foto original (nunca falla). Verifica los precios vigentes en <https://poof.bg/pricing>.
4. La llave nunca va en el frontend: solo el backend llama a poof.bg. Límite propio: 30 recortes por usuario y hora.
5. `RECORTE_TAMANO=medium` (por defecto, 1,5 MP) basta para las tarjetas; el precio no depende del tamaño.

## 7. Autorrelleno con IA (Groq)

En «Vender → Información», al subir la foto principal, la IA propone título, descripción y categoría de forma automática. Antes se pide una vez
el permiso explícito (aviso con enlaces a privacidad y términos); solo se envía esa foto, lo propuesto se marca
«Sugerido por IA» y siempre se puede editar.

1. Crea una cuenta en <https://console.groq.com> y genera una API key.
2. En Render → `akampar-api` → **Environment** añade `GROQ_API_KEY`. Sin ella el autocompletado avisa que no está disponible y
   todo lo demás funciona igual.
3. `GROQ_MODEL` debe ser un modelo con visión y modo JSON. El valor por defecto es `qwen/qwen3.8-27b`; los modelos de
   Groq cambian a menudo, así que confírmalo en <https://console.groq.com/docs/vision> antes de desplegar.
4. La llave nunca va en el frontend: solo el backend llama a Groq. Límite propio: 20 autorrellenos por usuario y hora.
5. Las fotos se mandan en base64 (ya comprimidas a ≤1600 px). El proveedor está citado en la política de privacidad.

## 8. Notificaciones push del navegador y revisión de publicaciones

Cada publicación nueva (o con cambios de contenido) queda **en revisión** hasta que un administrador la aprueba o
rechaza en el panel («Revisión»). Define `PANEL_URL` para que el correo a los administradores lleve el enlace.

Para las push (escritorio, Android y iPhone con la web instalada; la app de las tiendas aún no):

1. Genera el par de claves **una sola vez**, en tu PC: `docker compose exec backend python -m app.notificaciones.claves`
2. En Render → `akampar-api` → **Environment** añade `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`. Usa un par distinto
   al de desarrollo. La privada nunca va a git.
3. Sin ellas todo funciona igual: los avisos siguen en la app y por correo.
4. Cada envío a revisión y cada decisión mandan correos que cuentan para `MAIL_DAILY_LIMIT`.

## Notas

- El API del panel (`/api/v1/admin/*`) también existe en el dominio de Render; está protegido
  por login de administrador, pero no por separación de dominios como en nginx.
- `FORWARDED_ALLOW_IPS=*` confía en la cabecera `X-Forwarded-For`; es aceptable para la demo,
  no para producción real (ahí conviene un dominio propio y el proxy de confianza explícito).
- Vercel Hobby es solo para uso no comercial: para vender de verdad hay que pasar a pago
  o mover las webs a Cloudflare Pages.
- Neon gratis suspende el cómputo tras 5 min sin uso; la primera consulta tarda un instante.
