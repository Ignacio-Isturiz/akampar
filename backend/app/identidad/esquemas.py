"""Contratos del API. Las reglas replican las de `frontend/src/lib/validacion.ts`."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from pydantic.alias_generators import to_camel

from app.core.almacenamiento import MAX_BYTES


def _es_especial(caracter: str) -> bool:
    return not (caracter.isalnum() or caracter.isspace())


def _contrasena_fuerte(valor: str) -> str:
    reglas = (str.isupper, str.islower, str.isdigit, _es_especial)
    if not all(any(regla(c) for c in valor) for regla in reglas):
        raise ValueError("La contraseña necesita mayúscula, minúscula, número y un carácter especial.")
    return valor


def _nombre_valido(valor: str) -> str:
    letras_y_signos = all(c.isalpha() or c.isspace() or c in "'.-" for c in valor)
    if not (valor[:1].isalpha() and letras_y_signos):
        raise ValueError("Usa solo letras y espacios.")
    return valor


Correo = Annotated[EmailStr, Field(max_length=254), AfterValidator(str.lower)]
ContrasenaNueva = Annotated[str, Field(min_length=8, max_length=128), AfterValidator(_contrasena_fuerte)]
Contrasena = Annotated[str, Field(min_length=1, max_length=128)]
Nombre = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60), AfterValidator(_nombre_valido)
]
Codigo = Annotated[str, Field(pattern=r"^\d{6}$")]
Identificador = Annotated[str, Field(min_length=1, max_length=64)]


class Esquema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class ConCliente(Esquema):
    # «app»: el token de renovación va en el cuerpo (almacenamiento seguro); «web»: en cookie HttpOnly.
    cliente: Literal["web", "app"] = "web"


Telefono = Annotated[str, Field(pattern=r"^(3\d{9}|60\d{8})$")]
Ciudad = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


class Registro(Esquema):
    nombre: Nombre
    correo: Correo
    telefono: Telefono
    # La app la toma de la dirección que puso la persona; sin dirección todavía, no hay.
    ciudad: Ciudad | None = None
    contrasena: ContrasenaNueva
    acepta_terminos: datetime


class RegistroCreado(Esquema):
    registro_id: str


class VerificarCorreo(ConCliente):
    registro_id: Identificador
    codigo: Codigo


class Reenviar(Esquema):
    correo: Correo
    registro_id: Identificador


class Login(ConCliente):
    correo: Correo
    contrasena: Contrasena


class Social(ConCliente):
    id_token: Annotated[str, Field(min_length=20, max_length=4096)]
    nonce: Annotated[str, Field(max_length=256)] | None = None
    codigo_autorizacion: Annotated[str, Field(max_length=1024)] | None = None
    nombre: Nombre | None = None
    acepta_terminos: datetime


class SoloCorreo(Esquema):
    correo: Correo


class CodigoRecuperacion(Esquema):
    correo: Correo
    codigo: Codigo


class TokenRecuperacion(Esquema):
    token: str


class NuevaContrasena(Esquema):
    token: Annotated[str, Field(min_length=1, max_length=128)]
    contrasena: ContrasenaNueva


class Renovacion(Esquema):
    token_renovacion: Annotated[str, Field(max_length=128)] | None = None


class CambioContrasena(Esquema):
    actual: Contrasena
    nueva: ContrasenaNueva


class BorrarCuenta(Esquema):
    contrasena: Contrasena | None = None


class UsuarioPublico(Esquema):
    id: str
    nombre: str
    correo: str
    telefono: str | None
    ciudad: str | None
    proveedor: Literal["correo", "google", "apple"]
    # URL pública de la foto de perfil; sin foto, la app muestra las iniciales.
    foto: str | None = None


class EdicionPerfil(Esquema):
    """Datos que la persona puede cambiar de su perfil. El correo no: es con lo que ingresa."""

    nombre: Nombre
    ciudad: Ciudad | None = None
    # Obligatorio. Google y Apple no lo entregan: esas cuentas lo escriben aquí.
    telefono: Telefono


class Celular(Esquema):
    """El celular es obligatorio: las cuentas que llegan sin él (Google, Apple) lo dan al entrar."""

    telefono: Telefono


class FirmaFoto(Esquema):
    tipo: Literal["image/jpeg", "image/png", "image/webp"]
    tamano: Annotated[int, Field(ge=1, le=MAX_BYTES)]


class FotoFirmada(Esquema):
    clave: str
    url: str
    cabeceras: dict[str, str]


class FotoPerfil(Esquema):
    clave: Annotated[str, Field(min_length=1, max_length=200)]


class RespuestaSesion(Esquema):
    usuario: UsuarioPublico
    token: str
    token_renovacion: str | None = None
