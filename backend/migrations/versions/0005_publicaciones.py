"""Publicaciones, sus fotos, los reportes y el registro de actividad."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"


def _fecha(nombre: str, **opciones) -> sa.Column:
    return sa.Column(nombre, sa.DateTime(timezone=True), **opciones)


def upgrade() -> None:
    op.create_table(
        "publicaciones",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("vendedor_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("categoria_id", sa.String(36), sa.ForeignKey("categorias.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("subcategoria_id", sa.String(36), sa.ForeignKey("categorias.id", ondelete="RESTRICT")),
        sa.Column("titulo", sa.String(70), nullable=False),
        sa.Column("descripcion", sa.String(600), nullable=False),
        sa.Column("estado", sa.String(20), nullable=False),
        sa.Column("precio", sa.BigInteger, nullable=False),
        sa.Column("acepta_ofertas", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("precio_minimo", sa.BigInteger, nullable=False),
        sa.Column("entrega", sa.String(10), nullable=False),
        sa.Column("ciudad", sa.String(80), nullable=False),
        sa.Column("atributos", sa.JSON, nullable=False),
        sa.Column("situacion", sa.String(10), nullable=False),
        _fecha("creada_en", nullable=False),
        _fecha("actualizada_en", nullable=False),
    )
    for columna in ("vendedor_id", "categoria_id", "subcategoria_id", "ciudad"):
        op.create_index(f"ix_publicaciones_{columna}", "publicaciones", [columna])
    op.create_index("ix_publicaciones_situacion_creada", "publicaciones", ["situacion", "creada_en"])

    op.create_table(
        "fotos_publicacion",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "publicacion_id", sa.String(36), sa.ForeignKey("publicaciones.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("orden", sa.Integer, nullable=False),
        sa.Column("clave", sa.String(200), nullable=False, unique=True),
        sa.UniqueConstraint("publicacion_id", "orden"),
    )
    op.create_index("ix_fotos_publicacion_publicacion_id", "fotos_publicacion", ["publicacion_id"])

    op.create_table(
        "reportes",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "publicacion_id", sa.String(36), sa.ForeignKey("publicaciones.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("usuario_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("motivo", sa.String(20), nullable=False),
        sa.Column("detalle", sa.String(300)),
        _fecha("creado_en", nullable=False),
        sa.UniqueConstraint("publicacion_id", "usuario_id"),
    )
    op.create_index("ix_reportes_publicacion_id", "reportes", ["publicacion_id"])
    op.create_index("ix_reportes_usuario_id", "reportes", ["usuario_id"])

    op.create_table(
        "actividad",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("usuario_id", sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE")),
        sa.Column("accion", sa.String(30), nullable=False),
        sa.Column("publicacion_id", sa.String(36), nullable=False),
        sa.Column("titulo", sa.String(70), nullable=False),
        _fecha("creada_en", nullable=False),
    )
    op.create_index("ix_actividad_usuario_id", "actividad", ["usuario_id"])
    op.create_index("ix_actividad_publicacion_id", "actividad", ["publicacion_id"])
    op.create_index("ix_actividad_creada_en", "actividad", ["creada_en"])


def downgrade() -> None:
    for tabla in ("actividad", "reportes", "fotos_publicacion", "publicaciones"):
        op.drop_table(tabla)
