# AKAMPAR

Marketplace de artículos deportivos usados para Colombia.

## Estructura

- `backend/` — API con FastAPI (Python)
- `frontend/` — App web con React + Vite (TypeScript) + Capacitor
- `landing/` — Landing de marca (React + Vite prerenderizada a HTML estático, sin Capacitor)
- `database/` — PostgreSQL
- `compose.yaml` — stack Docker `akampar`, une los módulos anteriores

## Docker (recomendado)

Cada servicio tiene su propio `compose.yaml` dentro de su carpeta; el `compose.yaml`
de la raíz los incluye. Para agregar un servicio nuevo (redis, worker, etc.), crea su
carpeta con su `compose.yaml` y añádelo a la lista `include`.

```bash
cp .env.example .env
docker compose up --build
```

| Contenedor         | URL / puerto                     |
| ------------------ | -------------------------------- |
| `akampar-frontend` | http://localhost:5173            |
| `akampar-landing`  | http://localhost:5174            |
| `akampar-backend`  | http://localhost:8000/docs       |
| `akampar-db`       | `localhost:5433` (PostgreSQL 18) |

Backend y frontend montan el código fuente, así que los cambios se recargan solos.
Los datos de la base viven en el volumen `akampar-db-data`
(`docker compose down -v` lo borra).

Para levantar solo una parte: `docker compose up db backend`.

## Sin Docker

## Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows (en macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
fastapi dev app/main.py
```

API en http://localhost:8000 — documentación en http://localhost:8000/docs

## Frontend

```bash
cd frontend
npm install
npm run dev
```

App en http://localhost:5173. Las peticiones a `/api` se redirigen al backend.

## Landing

```bash
cd landing
npm install
npm run dev        # http://localhost:5174
npm run build      # prerender a HTML estático en dist/ (+ sitemap.xml y robots.txt)
npm run preview    # sirve dist/ en http://localhost:4174, como nginx en producción
```

Sitio de marca, separado de la app: no entra en el build de Capacitor ni en la PWA.
Las URLs de la app web y del sitio salen de `.env.development` / `.env.production`
(`VITE_APP_URL`, `VITE_SITE_URL`). Cifras, correo, redes y enlaces de tiendas se editan en
`landing/src/config.ts`; las páginas legales, en `landing/src/pages/Legal.tsx`.

## App móvil (Capacitor)

El frontend se empaqueta como app nativa con Capacitor (`appId: com.akampar.app`).
Los proyectos nativos están en `frontend/android` y `frontend/ios`. El mismo código de
`frontend/src` sirve para web, Android e iOS (ver reglas en `CLAUDE.md`).

```bash
cd frontend
npm run cap:sync      # build móvil (.env.mobile) + copia a android/ios
npm run cap:android   # sync + abre Android Studio
npm run cap:ios       # sync + abre Xcode (solo macOS)
npm run check         # lint + cap:sync: verifica que el cambio funciona en todas
```

En móvil no existe el proxy de Vite: la app llama al backend con la URL de `VITE_API_URL`
en `frontend/.env.mobile` (`http://10.0.2.2:8000` = tu PC vista desde el emulador). Para un
teléfono físico crea `frontend/.env.mobile.local` con la IP de tu PC en la red local.

Requisitos: Android Studio (con Android SDK) para Android; macOS + Xcode para iOS.

CHECKLIST SEMANAS:
https://cronograma-akampar.vercel.app/
