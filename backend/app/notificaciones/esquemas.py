"""Contratos de las notificaciones y las suscripciones push."""

from datetime import datetime
from typing import Annotated

from pydantic import Field

from app.identidad.esquemas import Esquema


class Aviso(Esquema):
    id: str
    tipo: str
    titulo: str
    texto: str
    destino: str
    creada_en: datetime
    leida: bool


class PaginaAvisos(Esquema):
    items: list[Aviso]
    total: int
    sin_leer: int
    pagina: int
    por_pagina: int


class FiltroAvisos(Esquema):
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=100)] = 30


class SinLeer(Esquema):
    sin_leer: int


class MarcarLeidas(Esquema):
    # Sin ids se marcan todas.
    ids: Annotated[list[Annotated[str, Field(max_length=36)]], Field(max_length=100)] | None = None


class ClavesPush(Esquema):
    p256dh: Annotated[str, Field(min_length=1, max_length=200)]
    auth: Annotated[str, Field(min_length=1, max_length=100)]


class Suscripcion(Esquema):
    endpoint: Annotated[str, Field(max_length=1000)]
    keys: ClavesPush


class BajaPush(Esquema):
    endpoint: Annotated[str, Field(max_length=1000)]


class ClavePublica(Esquema):
    clave: str | None  # null: el servidor no tiene push configurado
