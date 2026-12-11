"""Tablas del módulo de identidad."""

import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora

USUARIOS_ID = "usuarios.id"


def nuevo_id() -> str:
    return str(uuid.uuid4())


def _fk_usuario():
    return mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)


# Roles. «admin» puede todo en el panel; «usuario» solo actúa sobre lo suyo en la app.
Rol = Literal["usuario", "admin"]
ROLES: tuple[Rol, ...] = ("usuario", "admin")


class Usuario(Base):
    __tablename__ = "usuarios"
    __table_args__ = (CheckConstraint("rol IN ('usuario', 'admin')", name="ck_usuarios_rol"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    correo: Mapped[str] = mapped_column(String(254), unique=True)
    nombre: Mapped[str] = mapped_column(String(60))
    telefono: Mapped[str | None] = mapped_column(String(10))
    ciudad: Mapped[str | None] = mapped_column(String(80))
    hash_contrasena: Mapped[str | None] = mapped_column(String(255))
    acepto_terminos_en: Mapped[datetime] = mapped_column(FechaUTC)
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    rol: Mapped[str] = mapped_column(String(10), default="usuario", server_default="usuario")
    suspendido_en: Mapped[datetime | None] = mapped_column(FechaUTC)
    motivo_suspension: Mapped[str | None] = mapped_column(String(300))
    # Clave de la foto de perfil en el almacenamiento (`perfiles/<id>/<aleatorio>.webp`); es pública.
    foto: Mapped[str | None] = mapped_column(String(200))

    @property
    def es_admin(self) -> bool:
        return self.rol == "admin"


class Identidad(Base):
    """Cuenta de Google o Apple enlazada a un usuario."""

    __tablename__ = "identidades"
    __table_args__ = (UniqueConstraint("proveedor", "sujeto"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    usuario_id: Mapped[str] = _fk_usuario()
    proveedor: Mapped[str] = mapped_column(String(10))
    sujeto: Mapped[str] = mapped_column(String(255))
    token_revocacion: Mapped[str | None] = mapped_column(String(2048))


class RegistroPendiente(Base):
    """Registro sin confirmar. El usuario solo se crea al escribir el código correcto."""

    __tablename__ = "registros_pendientes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    correo: Mapped[str] = mapped_column(String(254), index=True)
    nombre: Mapped[str] = mapped_column(String(60))
    telefono: Mapped[str] = mapped_column(String(10))
    ciudad: Mapped[str] = mapped_column(String(80))
    hash_contrasena: Mapped[str] = mapped_column(String(255))
    acepto_terminos_en: Mapped[datetime] = mapped_column(FechaUTC)
    hash_codigo: Mapped[str] = mapped_column(String(64))
    intentos: Mapped[int] = mapped_column(default=0)
    codigo_vence_en: Mapped[datetime] = mapped_column(FechaUTC)
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)


class Recuperacion(Base):
    """Código (y luego token de un solo uso) para crear una contraseña nueva."""

    __tablename__ = "recuperaciones"

    usuario_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), primary_key=True)
    hash_codigo: Mapped[str | None] = mapped_column(String(64))
    hash_token: Mapped[str | None] = mapped_column(String(64), unique=True)
    intentos: Mapped[int] = mapped_column(default=0)
    vence_en: Mapped[datetime] = mapped_column(FechaUTC)


class Sesion(Base):
    __tablename__ = "sesiones"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    usuario_id: Mapped[str] = _fk_usuario()
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    vence_en: Mapped[datetime] = mapped_column(FechaUTC)
    revocada_en: Mapped[datetime | None] = mapped_column(FechaUTC)
    # «admin»: solo se abre tras el segundo paso y no sirve para las rutas de usuario, ni al revés.
    ambito: Mapped[str] = mapped_column(String(10), default="usuario", server_default="usuario")


class TokenRenovacion(Base):
    """Cada token sirve una vez. Los usados se conservan para detectar reutilización."""

    __tablename__ = "tokens_renovacion"

    hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    sesion_id: Mapped[str] = mapped_column(ForeignKey("sesiones.id", ondelete="CASCADE"), index=True)
    usado_en: Mapped[datetime | None] = mapped_column(FechaUTC)


class DesafioAdmin(Base):
    """Segundo paso del ingreso al panel: código enviado al correo del administrador."""

    __tablename__ = "desafios_admin"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    usuario_id: Mapped[str] = _fk_usuario()
    hash_codigo: Mapped[str] = mapped_column(String(64))
    intentos: Mapped[int] = mapped_column(default=0)
    vence_en: Mapped[datetime] = mapped_column(FechaUTC)


class Auditoria(Base):
    """Quién hizo qué en el panel. Se conserva aunque se borre la cuenta del administrador."""

    __tablename__ = "auditoria"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    admin_id: Mapped[str | None] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="SET NULL"), index=True)
    accion: Mapped[str] = mapped_column(String(40))
    objeto_id: Mapped[str] = mapped_column(String(36), index=True)
    detalle: Mapped[str | None] = mapped_column(String(70))
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)


class Intento(Base):
    """Bitácora para limitar fuerza bruta y envíos de correo. La clave no guarda datos en claro."""

    __tablename__ = "intentos"
    __table_args__ = (Index("ix_intentos_clave_fecha", "clave", "creado_en"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    clave: Mapped[str] = mapped_column(String(80))
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)


class Origen(Base):
    """Respuesta anónima a «¿Dónde escuchaste de Akampar?»: sin cuenta, IP ni identificador del teléfono."""

    __tablename__ = "origenes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    canal: Mapped[str] = mapped_column(String(12), index=True)
    plataforma: Mapped[str] = mapped_column(String(8))  # android, ios, web
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
