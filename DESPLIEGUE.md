# Despliegue gratuito (demo para el cliente)

| Pieza | Servicio | Carpeta |
|---|---|---|
| Landing | Vercel (proyecto 1) | `landing/` |
| App web | Vercel (proyecto 2) | `frontend/` |
| Panel admin | Vercel (proyecto 3) | `admin/` |
| API | Render (Web Service gratis) | `backend/` (`render.yaml`) |
| Base de datos | Neon (PostgreSQL) | — |
| Fotos de usuarios | Cloudflare R2 | pendiente: llega con «subir producto» |

Las imágenes de categorías, banners e íconos viajan dentro del build del frontend
(`frontend/src/assets/img`) y las sirve el CDN de Vercel; no necesitan R2 todavía.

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

## 5. Cloudflare R2 (cuando se implemente subir productos)

Crear bucket, activar acceso público (o dominio propio) y generar credenciales S3.
Se añadirán `R2_*` a `render.yaml` junto con esa funcionalidad.

## Notas

- El API del panel (`/api/v1/admin/*`) también existe en el dominio de Render; está protegido
  por login de administrador, pero no por separación de dominios como en nginx.
- `FORWARDED_ALLOW_IPS=*` confía en la cabecera `X-Forwarded-For`; es aceptable para la demo,
  no para producción real (ahí conviene un dominio propio y el proxy de confianza explícito).
- Vercel Hobby es solo para uso no comercial: para vender de verdad hay que pasar a pago
  o mover las webs a Cloudflare Pages.
- Neon gratis suspende el cómputo tras 5 min sin uso; la primera consulta tarda un instante.
