"""Rutas de publicaciones: lectura pública (con caché), publicar y gestión (y edición) de las propias."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query, Request, Response

from app.core.cache import respuesta_cacheable
from app.identidad.rutas import Actual, Db
from app.publicaciones import busqueda, esquemas, servicio, vendedores
from app.ubicacion.cabecera import ZonaDeBusqueda, segun_zona
from app.ubicacion.esquemas import UbicacionExacta

SEGUNDOS_CACHE = 30

publico = APIRouter(prefix="/api/v1/publicaciones", tags=["publicaciones"])
propias = APIRouter(prefix="/api/v1/cuenta", tags=["mis publicaciones"])
perfiles = APIRouter(prefix="/api/v1/vendedores", tags=["vendedores"])


@publico.get("", response_model=esquemas.PaginaPublicaciones)
def listar(
    request: Request, db: Db, filtro: Annotated[esquemas.FiltroPublicaciones, Query()], desde: ZonaDeBusqueda
) -> Response:
    pagina = servicio.listar(db, filtro, desde)
    return segun_zona(respuesta_cacheable(request, pagina, SEGUNDOS_CACHE), desde, SEGUNDOS_CACHE)


# Antes de «/{publicacion_id}»: si no, «sugerencias» se tomaría como un id.
@publico.get("/sugerencias", response_model=esquemas.Sugerencias)
def sugerencias(
    request: Request, db: Db, pedido: Annotated[esquemas.PedidoSugerencias, Query()], desde: ZonaDeBusqueda
) -> Response:
    """Mientras se escribe en el buscador. Se pide con pausa entre teclas y queda en caché."""
    halladas = busqueda.sugerencias(db, pedido, desde)
    return segun_zona(respuesta_cacheable(request, halladas, SEGUNDOS_CACHE), desde, SEGUNDOS_CACHE)


@publico.get("/valores", response_model=esquemas.ValoresUsados)
def valores(request: Request, db: Db, pedido: Annotated[esquemas.PedidoValores, Query()]) -> Response:
    """Valores ya usados de un dato de la ficha (la marca), para autocompletar al publicar."""
    usados = esquemas.ValoresUsados(valores=busqueda.valores_usados(db, pedido.atributo, pedido.q))
    return respuesta_cacheable(request, usados, SEGUNDOS_CACHE)


@publico.get("/{publicacion_id}", response_model=esquemas.Detalle)
def detalle(publicacion_id: str, request: Request, db: Db) -> Response:
    return respuesta_cacheable(request, servicio.detalle(db, publicacion_id), SEGUNDOS_CACHE)


@publico.post("/fotos", status_code=201)
def firmar_foto(datos: esquemas.FirmaFoto, db: Db, actual: Actual) -> esquemas.FotoFirmada:
    return servicio.firmar_foto(db, actual[0], datos)


@publico.post("/recorte")
def recortar(datos: esquemas.PedidoRecorte, db: Db, actual: Actual) -> esquemas.Recorte:
    return servicio.recortar_foto(db, actual[0], datos.clave)


@publico.post("/autorrellenar")
def autorrellenar(datos: esquemas.PedidoAutorrelleno, db: Db, actual: Actual) -> esquemas.Sugerencia:
    return servicio.autorrellenar(db, actual[0], datos.claves)


@publico.post("", status_code=201)
def publicar(datos: esquemas.PublicacionNueva, db: Db, actual: Actual, tareas: BackgroundTasks) -> esquemas.Detalle:
    publicacion = servicio.crear(db, actual[0], datos, tareas)
    return servicio.detalle_de(db, publicacion, actual[0])


@publico.post("/{publicacion_id}/reportes", status_code=204)
def reportar(
    publicacion_id: str, datos: esquemas.NuevoReporte, db: Db, actual: Actual, tareas: BackgroundTasks
) -> None:
    servicio.reportar(db, actual[0], publicacion_id, datos, tareas)


@perfiles.get("/{vendedor_id}", response_model=esquemas.PerfilPublico)
def perfil_publico(vendedor_id: str, request: Request, db: Db) -> Response:
    return respuesta_cacheable(request, vendedores.perfil(db, vendedor_id), SEGUNDOS_CACHE)


@perfiles.post("/{vendedor_id}/reportes", status_code=204)
def reportar_vendedor(
    vendedor_id: str, datos: esquemas.NuevoReporteUsuario, db: Db, actual: Actual, tareas: BackgroundTasks
) -> None:
    vendedores.reportar(db, actual[0], vendedor_id, datos, tareas)


@propias.get("/publicaciones")
def mis_publicaciones(db: Db, actual: Actual) -> list[esquemas.Mia]:
    return servicio.mias(db, actual[0])


@propias.get("/publicaciones/{publicacion_id}")
def mi_publicacion(publicacion_id: str, db: Db, actual: Actual) -> esquemas.Editable:
    return servicio.editable(db, actual[0], publicacion_id)


@propias.put("/publicaciones/{publicacion_id}")
def editar(
    publicacion_id: str, datos: esquemas.PublicacionNueva, db: Db, actual: Actual, tareas: BackgroundTasks
) -> esquemas.CambiosGuardados:
    situacion = servicio.editar(db, actual[0], publicacion_id, datos, tareas)
    return esquemas.CambiosGuardados(situacion=situacion)


@propias.patch("/publicaciones/{publicacion_id}", status_code=204)
def cambiar_situacion(publicacion_id: str, datos: esquemas.CambioSituacion, db: Db, actual: Actual) -> None:
    servicio.cambiar_situacion(db, actual[0], publicacion_id, datos.situacion)


@propias.delete("/publicaciones/{publicacion_id}", status_code=204)
def eliminar(publicacion_id: str, db: Db, actual: Actual) -> None:
    servicio.eliminar(db, actual[0], publicacion_id)


@propias.put("/publicaciones-ubicacion", status_code=204)
def mover_publicaciones(datos: UbicacionExacta, db: Db, actual: Actual) -> None:
    servicio.mover_todas(db, actual[0], datos)


@propias.get("/actividad")
def mi_actividad(
    db: Db, actual: Actual, filtro: Annotated[esquemas.FiltroActividad, Query()]
) -> esquemas.PaginaActividad:
    return servicio.actividad_de(db, actual[0], filtro.pagina, filtro.por_pagina)
