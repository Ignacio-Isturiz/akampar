"""Rutas de ubicación. Van por POST para que lo escrito y las coordenadas no queden en las URLs."""

from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks

from app.identidad import limites
from app.identidad.rutas import Actual, Db, Ip
from app.ubicacion import encuentros, esquemas, geocodificador, servicio

GEOCODIFICAR = limites.Regla("geocodificar", 120, timedelta(hours=1))

publico = APIRouter(prefix="/api/v1/ubicacion", tags=["ubicación"])
propias = APIRouter(prefix="/api/v1/cuenta/ubicacion", tags=["ubicación"])
chats = APIRouter(prefix="/api/v1/conversaciones/{conversacion_id}/encuentro", tags=["encuentro"])


@publico.post("/lugares")
def buscar_lugares(datos: esquemas.BusquedaLugar, db: Db, ip: Ip) -> esquemas.Lugares:
    limites.consumir(db, (GEOCODIFICAR, ip))
    return esquemas.Lugares(items=geocodificador.buscar(datos.texto))


@publico.post("/punto")
def nombrar_punto(datos: esquemas.Punto, db: Db, ip: Ip) -> esquemas.Lugar | None:
    servicio.exigir_en_colombia(datos.lat, datos.lon)
    limites.consumir(db, (GEOCODIFICAR, ip))
    return geocodificador.nombrar(datos.lat, datos.lon)


@propias.get("")
def mi_ultimo_lugar(db: Db, actual: Actual) -> esquemas.UbicacionExacta | None:
    return servicio.ultima_de(db, actual[0].id)


@chats.get("")
def ver_encuentro(conversacion_id: str, db: Db, actual: Actual) -> esquemas.EstadoEncuentro:
    return encuentros.estado(db, actual[0], conversacion_id)


@chats.post("", status_code=204)
def proponer_encuentro(
    conversacion_id: str, datos: esquemas.NuevoEncuentro, db: Db, actual: Actual, tareas: BackgroundTasks
) -> None:
    encuentros.proponer(db, actual[0], conversacion_id, datos, tareas)


@chats.post("/{encuentro_id}/aceptar", status_code=204)
def aceptar_encuentro(conversacion_id: str, encuentro_id: str, db: Db, actual: Actual, tareas: BackgroundTasks) -> None:
    encuentros.aceptar(db, actual[0], conversacion_id, encuentro_id, tareas)
