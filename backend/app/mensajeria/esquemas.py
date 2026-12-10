"""Contratos del chat y las ofertas."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.identidad.esquemas import Esquema
from app.publicaciones.esquemas import MAX_PRECIO
from app.resenas.esquemas import ResenaDelChat

Texto = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
Monto = Annotated[int, Field(ge=1, le=MAX_PRECIO)]
EstadoOferta = Literal[
    "pendiente", "aceptada", "completada", "rechazada", "contraofertada", "retirada", "cancelada", "anulada", "vencida"
]
Accion = Literal["aceptar", "rechazar", "retirar", "cancelar"]


class NuevoMensaje(Esquema):
    texto: Texto


class NuevaOferta(Esquema):
    monto: Monto
    mensaje: Texto | None = None


class NuevaConversacion(Esquema):
    """El chat nace con el primer mensaje o la primera oferta: no hay conversaciones vacías."""

    publicacion_id: Annotated[str, Field(min_length=1, max_length=36)]
    texto: Texto | None = None
    monto: Monto | None = None

    @model_validator(mode="after")
    def con_algo(self) -> NuevaConversacion:
        if self.texto is None and self.monto is None:
            raise ValueError("Escribe un mensaje o haz una oferta.")
        return self


class Entrega(Esquema):
    codigo: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{6}$")]


class Codigo(Esquema):
    codigo: str
    vence_en: datetime


class Persona(Esquema):
    id: str
    nombre: str
    foto: str | None = None


class Producto(Esquema):
    id: str | None  # vacío: la publicación se eliminó
    titulo: str
    precio: int | None = None
    foto: str | None = None
    situacion: Literal["disponible", "reservado", "vendido", "no_disponible"]
    acepta_ofertas: bool = False


class OfertaVista(Esquema):
    id: str
    monto: int
    precio_publicado: int
    mia: bool
    estado: EstadoOferta
    vence_en: datetime


class MensajeVisto(Esquema):
    id: int
    tipo: Literal["texto", "oferta", "sistema"]
    mio: bool
    texto: str
    creado_en: datetime
    oferta: OfertaVista | None = None


class Creada(Esquema):
    id: str


class Resumen(Esquema):
    id: str
    publicacion_id: str | None
    soy: Literal["comprador", "vendedor"]
    con: Persona
    titulo: str
    ultimo: str
    actualizada_en: datetime
    sin_leer: bool


class Detalle(Esquema):
    id: str
    soy: Literal["comprador", "vendedor"]
    con: Persona
    producto: Producto
    mensajes: list[MensajeVisto]
    # La oferta aceptada que sigue en plazo: es la que reserva el artículo.
    acuerdo: OfertaVista | None = None
    bloqueada: bool  # la bloqueé yo
    puede_escribir: bool
    puede_ofertar: bool
    resena: ResenaDelChat | None = None


class SinLeer(Esquema):
    total: int
