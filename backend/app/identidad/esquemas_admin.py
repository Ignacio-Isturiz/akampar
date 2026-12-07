"""Contratos del panel de administración."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.identidad.esquemas import Codigo, Contrasena, Correo, Esquema, Identificador, Nombre
from app.identidad.modelos import Rol


class LoginAdmin(Esquema):
    correo: Correo
    contrasena: Contrasena


class DesafioCreado(Esquema):
    desafio_id: str


class CodigoAdmin(Esquema):
    desafio_id: Identificador
    codigo: Codigo


class Administrador(Esquema):
    id: str
    nombre: str
    correo: str


class SesionAdmin(Esquema):
    usuario: Administrador
    token: str


class FiltroUsuarios(Esquema):
    q: Annotated[str, Field(max_length=100)] = ""
    estado: Literal["todos", "activos", "suspendidos"] = "todos"
    rol: Literal["todos", "usuario", "admin"] = "todos"
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=100)] = 20


class UsuarioAdmin(Esquema):
    id: str
    nombre: str
    correo: str
    telefono: str | None
    proveedor: Literal["correo", "google", "apple"]
    rol: Rol
    creado_en: datetime
    acepto_terminos_en: datetime
    suspendido_en: datetime | None
    motivo_suspension: str | None
    foto: str | None = None


class PaginaUsuarios(Esquema):
    items: list[UsuarioAdmin]
    total: int
    pagina: int
    por_pagina: int


class Suspension(Esquema):
    motivo: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]


class CambioRol(Esquema):
    rol: Rol


class CuentaEquipo(Esquema):
    nombre: Nombre
    correo: Correo
