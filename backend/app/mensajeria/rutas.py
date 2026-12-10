"""Rutas del chat y las ofertas. Todas piden sesión y solo dejan ver las conversaciones propias."""

from fastapi import APIRouter, BackgroundTasks

from app.identidad.rutas import Actual, Db
from app.mensajeria import esquemas, ofertas, servicio
from app.publicaciones.esquemas import NuevoReporteUsuario

chats = APIRouter(prefix="/api/v1/conversaciones", tags=["chat"])
bloqueos = APIRouter(prefix="/api/v1/cuenta/bloqueos", tags=["chat"])


@chats.get("")
def listar(db: Db, actual: Actual) -> list[esquemas.Resumen]:
    return servicio.listar(db, actual[0])


@chats.post("", status_code=201)
def iniciar(datos: esquemas.NuevaConversacion, db: Db, actual: Actual, tareas: BackgroundTasks) -> esquemas.Creada:
    return esquemas.Creada(id=servicio.iniciar(db, actual[0], datos, tareas))


# Antes de «/{conversacion_id}»: si no, «sin-leer» se tomaría como un id.
@chats.get("/sin-leer")
def sin_leer(db: Db, actual: Actual) -> esquemas.SinLeer:
    return esquemas.SinLeer(total=servicio.sin_leer(db, actual[0]))


@chats.get("/{conversacion_id}")
def ver(conversacion_id: str, db: Db, actual: Actual) -> esquemas.Detalle:
    return servicio.ver(db, actual[0], conversacion_id)


@chats.post("/{conversacion_id}/mensajes", status_code=204)
def escribir(
    conversacion_id: str, datos: esquemas.NuevoMensaje, db: Db, actual: Actual, tareas: BackgroundTasks
) -> None:
    servicio.escribir(db, actual[0], conversacion_id, datos.texto, tareas)


@chats.post("/{conversacion_id}/ofertas", status_code=204)
def ofertar(conversacion_id: str, datos: esquemas.NuevaOferta, db: Db, actual: Actual, tareas: BackgroundTasks) -> None:
    servicio.ofertar(db, actual[0], conversacion_id, datos, tareas)


@chats.post("/{conversacion_id}/ofertas/{oferta_id}/{accion}", status_code=204)
def responder(
    conversacion_id: str,
    oferta_id: str,
    accion: esquemas.Accion,
    db: Db,
    actual: Actual,
    tareas: BackgroundTasks,
) -> None:
    servicio.responder(db, actual[0], conversacion_id, oferta_id, accion, tareas)


@chats.get("/{conversacion_id}/entrega")
def codigo(conversacion_id: str, db: Db, actual: Actual) -> esquemas.Codigo:
    return ofertas.codigo(db, actual[0], servicio.al_dia(db, actual[0], conversacion_id))


@chats.post("/{conversacion_id}/entrega", status_code=204)
def confirmar_entrega(
    conversacion_id: str, datos: esquemas.Entrega, db: Db, actual: Actual, tareas: BackgroundTasks
) -> None:
    c = servicio.al_dia(db, actual[0], conversacion_id)
    ofertas.confirmar_entrega(db, actual[0], c, datos.codigo, tareas)


@chats.post("/{conversacion_id}/reportes", status_code=204)
def reportar(conversacion_id: str, datos: NuevoReporteUsuario, db: Db, actual: Actual, tareas: BackgroundTasks) -> None:
    servicio.reportar(db, actual[0], conversacion_id, datos, tareas)


@bloqueos.put("/{usuario_id}", status_code=204)
def bloquear(usuario_id: str, db: Db, actual: Actual) -> None:
    servicio.bloquear(db, actual[0], usuario_id)


@bloqueos.delete("/{usuario_id}", status_code=204)
def desbloquear(usuario_id: str, db: Db, actual: Actual) -> None:
    servicio.desbloquear(db, actual[0], usuario_id)
