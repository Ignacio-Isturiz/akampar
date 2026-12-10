from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app import db
from app.catalogo import rutas as rutas_catalogo
from app.core.config import ajustes
from app.core.errors import registrar_errores
from app.identidad import origenes, rutas, rutas_admin
from app.mensajeria import rutas as rutas_mensajeria
from app.notificaciones import rutas as rutas_notificaciones
from app.publicaciones import panel as panel_publicaciones
from app.publicaciones import rutas as rutas_publicaciones
from app.resenas import rutas as rutas_resenas
from app.ubicacion import rutas as rutas_ubicacion


@asynccontextmanager
async def arranque(_: FastAPI):
    ajustes().validar()
    yield


app = FastAPI(title="AKAMPAR API", version="0.1.0", lifespan=arranque)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # web (Vite dev)
        "https://localhost",  # app Android (Capacitor)
        "capacitor://localhost",  # app iOS (Capacitor)
        *ajustes().origenes_extra,  # CORS_ORIGINS: dominios de producción que llaman al API directamente
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "X-Akampar-Cliente", "X-Akampar-Zona"],
    expose_headers=["Retry-After"],
)


@app.middleware("http")
async def cabeceras_de_seguridad(request: Request, call_next):
    respuesta = await call_next(request)
    respuesta.headers["X-Content-Type-Options"] = "nosniff"
    respuesta.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/v1/") and "cache-control" not in respuesta.headers:
        # Respuestas con tokens o datos personales. Las lecturas públicas fijan su propia caché.
        respuesta.headers["Cache-Control"] = "no-store"
    return respuesta


registrar_errores(app)
app.include_router(rutas.auth)
app.include_router(rutas.cuenta)
app.include_router(origenes.publico)
app.include_router(origenes.panel)
app.include_router(rutas_admin.auth)
app.include_router(rutas_admin.usuarios)
app.include_router(rutas_catalogo.publico)
app.include_router(rutas_catalogo.admin)
app.include_router(rutas_publicaciones.publico)
app.include_router(rutas_publicaciones.propias)
app.include_router(rutas_publicaciones.perfiles)
app.include_router(panel_publicaciones.router)
app.include_router(rutas_notificaciones.publico)
app.include_router(rutas_notificaciones.cuenta)
app.include_router(rutas_mensajeria.chats)
app.include_router(rutas_mensajeria.bloqueos)
app.include_router(rutas_resenas.router)
app.include_router(rutas_ubicacion.publico)
app.include_router(rutas_ubicacion.propias)
app.include_router(rutas_ubicacion.chats)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "database": "ok" if db.ping() else "error"}
