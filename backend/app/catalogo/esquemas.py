"""Contratos del catálogo."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StringConstraints

from app.identidad.esquemas import Esquema, Identificador

TipoAtributo = Literal["texto", "numero", "lista", "si_no"]


def _sin_repetidas(valores: list[str]) -> list[str]:
    if len({v.casefold() for v in valores}) != len(valores):
        raise ValueError("Hay opciones repetidas.")
    return valores


Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
Opcion = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Opciones = Annotated[list[Opcion], Field(max_length=50), AfterValidator(_sin_repetidas)]
# Posición entre hermanos, desde 1. Sin indicarla: al final si es nuevo, la misma si se edita.
Orden = Annotated[int | None, Field(ge=1, le=9999)]


class CategoriaNueva(Esquema):
    nombre: Nombre
    padre_id: Identificador | None = None
    orden: Orden = None


class CategoriaEdicion(Esquema):
    nombre: Nombre
    orden: Orden = None
    activa: bool


class AtributoEdicion(Esquema):
    nombre: Nombre
    tipo: TipoAtributo
    opciones: Opciones = []
    obligatorio: bool = False
    filtrable: bool = False
    orden: Orden = None
    activo: bool = True


class AtributoVista(AtributoEdicion):
    orden: int
    id: str
    clave: str


class SubcategoriaVista(Esquema):
    id: str
    nombre: str
    slug: str
    orden: int
    activa: bool
    creada_en: datetime
    atributos: list[AtributoVista]


class CategoriaVista(SubcategoriaVista):
    subcategorias: list[SubcategoriaVista]
