"""Rutas de las reseñas. Todas piden sesión."""

from fastapi import APIRouter, BackgroundTasks

from app.identidad.rutas import Actual, Db
from app.publicaciones.esquemas import NuevoReporteUsuario
from app.resenas import consultas, esquemas, servicio

router = APIRouter(prefix="/api/v1", tags=["reseñas"])


@router.post("/conversaciones/{conversacion_id}/resenas", status_code=204)
def calificar(conversacion_id: str, datos: esquemas.NuevaResena, db: Db, actual: Actual) -> None:
    servicio.calificar(db, actual[0], conversacion_id, datos)


@router.get("/cuenta/reputacion")
def mi_reputacion(db: Db, actual: Actual) -> esquemas.Reputacion:
    return consultas.reputacion(db, actual[0].id)


@router.get("/vendedores/{usuario_id}/resenas")
def de_otra_persona(usuario_id: str, db: Db, actual: Actual) -> list[esquemas.ResenaAnonima]:
    return servicio.de_otra_persona(db, actual[0], usuario_id)


@router.post("/resenas/{resena_id}/reportes", status_code=204)
def reportar(resena_id: str, datos: NuevoReporteUsuario, db: Db, actual: Actual, tareas: BackgroundTasks) -> None:
    servicio.reportar(db, actual[0], resena_id, datos, tareas)
