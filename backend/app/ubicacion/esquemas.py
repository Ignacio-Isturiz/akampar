"""Contratos de ubicación. Solo `UbicacionExacta` lleva el punto exacto, y solo viaja a su dueño."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import AwareDatetime, Field, StringConstraints

from app.identidad.esquemas import Esquema

Latitud = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Longitud = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]


class Punto(Esquema):
    lat: Latitud
    lon: Longitud


class UbicacionExacta(Punto):
    """Lo que marca quien publica; también lo que se le devuelve para editar."""

    barrio: Nombre | None = None
    municipio: Nombre
    departamento: Nombre | None = None


class Zona(Punto):
    """El círculo que ve cualquiera."""

    radio_m: int


class Lugar(Punto):
    """Un resultado de la búsqueda de direcciones."""

    nombre: str
    detalle: str
    via: str | None = None
    """Calle o carrera, sin número de casa."""
    barrio: str | None
    municipio: str
    departamento: str | None


class Lugares(Esquema):
    items: list[Lugar]


class BusquedaLugar(Esquema):
    texto: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]


class NuevoEncuentro(Punto):
    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
    cuando: AwareDatetime


class Encuentro(Esquema):
    id: str
    nombre: str
    # Sin coordenadas cuando ya no está vigente.
    lat: float | None
    lon: float | None
    cuando: datetime
    estado: Literal["propuesto", "aceptado", "sin_vigencia", "entregado"]
    mio: bool
    # Solo a quien vende y propuso: el lugar está pegado a donde tiene el artículo.
    cerca_de_tu_articulo: bool = False


class EstadoEncuentro(Esquema):
    encuentro: Encuentro | None
    puede_proponer: bool
    zona: Zona | None  # dónde centrar la búsqueda de lugares
    limite: datetime | None  # hasta cuándo dura el acuerdo
