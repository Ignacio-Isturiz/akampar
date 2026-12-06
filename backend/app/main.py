from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app import db
from app.catalogo import rutas as rutas_catalogo
from app.core.config import ajustes
from app.core.errors import registrar_errores
from app.identidad import rutas, rutas_admin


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
    allow_headers=["Authorization", "Content-Type", "X-Akampar-Cliente"],
    expose_headers=["Retry-After"],
)


@app.middleware("http")
async def cabeceras_de_seguridad(request: Request, call_next):
    respuesta = await call_next(request)
    respuesta.headers["X-Content-Type-Options"] = "nosniff"
    respuesta.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/v1/"):
        respuesta.headers["Cache-Control"] = "no-store"  # respuestas con tokens o datos personales
    return respuesta


registrar_errores(app)
app.include_router(rutas.auth)
app.include_router(rutas.cuenta)
app.include_router(rutas_admin.auth)
app.include_router(rutas_admin.usuarios)
app.include_router(rutas_catalogo.publico)
app.include_router(rutas_catalogo.admin)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "database": "ok" if db.ping() else "error"}
