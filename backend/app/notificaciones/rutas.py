"""Rutas de notificaciones: la lista de la app y el registro de navegadores para push."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.core.config import ajustes
from app.identidad.rutas import Actual, Db
from app.notificaciones import esquemas, servicio

publico = APIRouter(prefix="/api/v1/push", tags=["push"])
cuenta = APIRouter(prefix="/api/v1/cuenta", tags=["notificaciones"])


@publico.get("/clave")
def clave_publica() -> esquemas.ClavePublica:
    cfg = ajustes()
    return esquemas.ClavePublica(clave=cfg.vapid_publica if cfg.push_configurado else None)


@cuenta.get("/notificaciones")
def listar(db: Db, actual: Actual, filtro: Annotated[esquemas.FiltroAvisos, Query()]) -> esquemas.PaginaAvisos:
    return servicio.listar(db, actual[0].id, filtro)


@cuenta.get("/notificaciones/sin-leer")
def sin_leer(db: Db, actual: Actual) -> esquemas.SinLeer:
    return esquemas.SinLeer(sin_leer=servicio.sin_leer(db, actual[0].id))


@cuenta.post("/notificaciones/leidas", status_code=204)
def marcar_leidas(datos: esquemas.MarcarLeidas, db: Db, actual: Actual) -> None:
    servicio.marcar_leidas(db, actual[0].id, datos.ids)


@cuenta.delete("/notificaciones/{aviso_id}", status_code=204)
def eliminar(aviso_id: str, db: Db, actual: Actual) -> None:
    servicio.eliminar(db, actual[0].id, aviso_id)


@cuenta.put("/push", status_code=204)
def suscribir(datos: esquemas.Suscripcion, db: Db, actual: Actual) -> None:
    servicio.suscribir(db, actual[0].id, actual[1], datos)


@cuenta.delete("/push", status_code=204)
def desuscribir(datos: esquemas.BajaPush, db: Db, actual: Actual) -> None:
    servicio.desuscribir(db, actual[0].id, datos.endpoint)
