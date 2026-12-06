"""Rutas del catálogo: lectura pública y gestión desde el panel."""

from fastapi import APIRouter, Request, Response

from app.catalogo import esquemas, servicio
from app.core.cache import respuesta_cacheable
from app.identidad.rutas import Db
from app.identidad.rutas_admin import Admin

publico = APIRouter(prefix="/api/v1/catalogo", tags=["catálogo"])
admin = APIRouter(prefix="/api/v1/admin/catalogo", tags=["panel: catálogo"])

Arbol = list[esquemas.CategoriaVista]


@publico.get("/categorias", response_model=Arbol)
def categorias_activas(request: Request, db: Db) -> Response:
    # Caché corta: un cambio del panel llega a la app en menos de un minuto.
    return respuesta_cacheable(request, servicio.arbol(db, solo_activos=True), 30)


@admin.get("/categorias")
def categorias(db: Db, _: Admin) -> Arbol:
    return servicio.arbol(db, solo_activos=False)


# Cada cambio devuelve el árbol completo: el panel se repinta sin pedirlo aparte.
@admin.post("/categorias", status_code=201)
def crear_categoria(datos: esquemas.CategoriaNueva, db: Db, quien: Admin) -> Arbol:
    servicio.crear_categoria(db, quien, datos)
    return servicio.arbol(db, solo_activos=False)


@admin.put("/categorias/{categoria_id}")
def editar_categoria(categoria_id: str, datos: esquemas.CategoriaEdicion, db: Db, quien: Admin) -> Arbol:
    servicio.editar_categoria(db, quien, categoria_id, datos)
    return servicio.arbol(db, solo_activos=False)


@admin.delete("/categorias/{categoria_id}")
def eliminar_categoria(categoria_id: str, db: Db, quien: Admin) -> Arbol:
    servicio.eliminar_categoria(db, quien, categoria_id)
    return servicio.arbol(db, solo_activos=False)


@admin.post("/categorias/{categoria_id}/atributos", status_code=201)
def crear_atributo(categoria_id: str, datos: esquemas.AtributoEdicion, db: Db, quien: Admin) -> Arbol:
    servicio.crear_atributo(db, quien, categoria_id, datos)
    return servicio.arbol(db, solo_activos=False)


@admin.put("/atributos/{atributo_id}")
def editar_atributo(atributo_id: str, datos: esquemas.AtributoEdicion, db: Db, quien: Admin) -> Arbol:
    servicio.editar_atributo(db, quien, atributo_id, datos)
    return servicio.arbol(db, solo_activos=False)


@admin.delete("/atributos/{atributo_id}")
def eliminar_atributo(atributo_id: str, db: Db, quien: Admin) -> Arbol:
    servicio.eliminar_atributo(db, quien, atributo_id)
    return servicio.arbol(db, solo_activos=False)
