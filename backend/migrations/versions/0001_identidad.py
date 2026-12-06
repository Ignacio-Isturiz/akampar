"""Tablas de identidad: usuarios, sesiones, códigos y límites."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None


def _fecha(nombre: str, opcional: bool = False) -> sa.Column:
    return sa.Column(nombre, sa.DateTime(timezone=True), nullable=opcional)


def _texto(nombre: str, largo: int, opcional: bool = False, **kw) -> sa.Column:
    return sa.Column(nombre, sa.String(largo), nullable=opcional, **kw)


def _id() -> sa.Column:
    return _texto("id", 36, primary_key=True)


def _referencia(nombre: str, destino: str, **kw) -> sa.Column:
    return sa.Column(nombre, sa.String(36), sa.ForeignKey(destino, ondelete="CASCADE"), nullable=False, **kw)


def upgrade() -> None:
    op.create_table(
        "usuarios",
        _id(),
        _texto("correo", 254, unique=True),
        _texto("nombre", 60),
        _texto("telefono", 10, True),
        _texto("ciudad", 80, True),
        _texto("hash_contrasena", 255, True),
        _fecha("acepto_terminos_en"),
        _fecha("creado_en"),
    )
    op.create_table(
        "identidades",
        _id(),
        _referencia("usuario_id", "usuarios.id", index=True),
        _texto("proveedor", 10),
        _texto("sujeto", 255),
        _texto("token_revocacion", 2048, True),
        sa.UniqueConstraint("proveedor", "sujeto"),
    )
    op.create_table(
        "registros_pendientes",
        _id(),
        _texto("correo", 254, index=True),
        _texto("nombre", 60),
        _texto("telefono", 10),
        _texto("ciudad", 80),
        _texto("hash_contrasena", 255),
        _fecha("acepto_terminos_en"),
        _texto("hash_codigo", 64),
        sa.Column("intentos", sa.Integer, nullable=False),
        _fecha("codigo_vence_en"),
        _fecha("creado_en"),
    )
    op.create_table(
        "recuperaciones",
        _referencia("usuario_id", "usuarios.id", primary_key=True),
        _texto("hash_codigo", 64, True),
        _texto("hash_token", 64, True, unique=True),
        sa.Column("intentos", sa.Integer, nullable=False),
        _fecha("vence_en"),
    )
    op.create_table(
        "sesiones",
        _id(),
        _referencia("usuario_id", "usuarios.id", index=True),
        _fecha("creada_en"),
        _fecha("vence_en"),
        _fecha("revocada_en", True),
    )
    op.create_table(
        "tokens_renovacion",
        _texto("hash", 64, primary_key=True),
        _referencia("sesion_id", "sesiones.id", index=True),
        _fecha("usado_en", True),
    )
    op.create_table(
        "intentos",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        _texto("clave", 80),
        _fecha("creado_en"),
        sa.Index("ix_intentos_clave_fecha", "clave", "creado_en"),
    )


def downgrade() -> None:
    for tabla in (
        "intentos",
        "tokens_renovacion",
        "sesiones",
        "recuperaciones",
        "registros_pendientes",
        "identidades",
        "usuarios",
    ):
        op.drop_table(tabla)
