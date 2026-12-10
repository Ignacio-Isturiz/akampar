"""Contratos de las reseñas. Ninguno lleva el autor: son anónimas."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.identidad.esquemas import Esquema

Estrellas = Annotated[float, Field(ge=0, le=5, multiple_of=0.5)]


class NuevaResena(Esquema):
    estrellas: Estrellas
    texto: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None


class Reputacion(Esquema):
    promedio: float | None  # vacío: todavía no tiene reseñas
    total: int


class ResenaAnonima(Esquema):
    id: str
    estrellas: float
    texto: str | None
    mes: str  # «2026-12»: el día exacto ayudaría a adivinar de qué venta salió


class ResenaDelChat(Esquema):
    """La calificación de la última venta de este chat, vista por quien pregunta."""

    estado: Literal["pendiente", "enviada"]
    vence_en: datetime
