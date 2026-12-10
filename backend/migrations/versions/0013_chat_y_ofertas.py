"""Chat, ofertas y bloqueos. La entrega pasa a ser siempre en persona y se quita su columna."""

import sqlalchemy as sa
from alembic import op

revision = "0013"
down_revision = "0012"

_FECHA = sa.DateTime(timezone=True)


def _usuario(nombre: str, **opciones) -> sa.Column:
    opciones.setdefault("nullable", False)
    return sa.Column(nombre, sa.String(36), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), **opciones)


def _publicacion() -> sa.Column:
    return sa.Column("publicacion_id", sa.String(36), sa.ForeignKey("publicaciones.id", ondelete="SET NULL"))


def _conversacion() -> sa.Column:
    llave = sa.ForeignKey("conversaciones.id", ondelete="CASCADE")
    return sa.Column("conversacion_id", sa.String(36), llave, nullable=False)


def upgrade() -> None:
    op.create_table(
        "conversaciones",
        sa.Column("id", sa.String(36), primary_key=True),
        _publicacion(),
        sa.Column("titulo", sa.String(70), nullable=False),
        _usuario("comprador_id"),
        _usuario("vendedor_id"),
        sa.Column("creada_en", _FECHA, nullable=False),
        sa.Column("actualizada_en", _FECHA, nullable=False),
        sa.Column("leido_comprador", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("leido_vendedor", sa.Integer(), nullable=False, server_default="0"),
        sa.UniqueConstraint("publicacion_id", "comprador_id"),
    )
    for columna in ("publicacion_id", "comprador_id", "vendedor_id"):
        op.create_index(f"ix_conversaciones_{columna}", "conversaciones", [columna])
    op.create_table(
        "ofertas",
        sa.Column("id", sa.String(36), primary_key=True),
        _conversacion(),
        _publicacion(),
        _usuario("autor_id"),
        sa.Column("monto", sa.BigInteger(), nullable=False),
        sa.Column("precio_publicado", sa.BigInteger(), nullable=False),
        sa.Column("estado", sa.String(15), nullable=False),
        sa.Column("creada_en", _FECHA, nullable=False),
        sa.Column("vence_en", _FECHA, nullable=False),
    )
    op.create_index("ix_ofertas_publicacion_estado", "ofertas", ["publicacion_id", "estado"])
    op.create_index("ix_ofertas_conversacion_id", "ofertas", ["conversacion_id"])
    op.create_index("ix_ofertas_autor_id", "ofertas", ["autor_id"])
    op.create_table(
        "mensajes",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        _conversacion(),
        _usuario("autor_id", nullable=True),
        sa.Column("tipo", sa.String(10), nullable=False),
        sa.Column("texto", sa.String(500), nullable=False),
        sa.Column("oferta_id", sa.String(36), sa.ForeignKey("ofertas.id", ondelete="CASCADE")),
        sa.Column("creado_en", _FECHA, nullable=False),
    )
    op.create_index("ix_mensajes_conversacion", "mensajes", ["conversacion_id", "id"])
    op.create_index("ix_mensajes_autor_id", "mensajes", ["autor_id"])
    op.create_index("ix_mensajes_oferta_id", "mensajes", ["oferta_id"])
    op.create_table(
        "bloqueos",
        _usuario("usuario_id", primary_key=True),
        _usuario("bloqueado_id", primary_key=True),
        sa.Column("creado_en", _FECHA, nullable=False),
    )
    op.create_index("ix_bloqueos_bloqueado_id", "bloqueos", ["bloqueado_id"])
    # En lote: SQLite no sabe añadir una llave foránea ni quitar columnas con ALTER.
    with op.batch_alter_table("reportes") as tabla:
        tabla.add_column(sa.Column("conversacion_id", sa.String(36)))
        tabla.create_foreign_key(
            "fk_reportes_conversacion", "conversaciones", ["conversacion_id"], ["id"], ondelete="SET NULL"
        )
    with op.batch_alter_table("publicaciones") as tabla:
        tabla.drop_column("entrega")


def downgrade() -> None:
    with op.batch_alter_table("publicaciones") as tabla:
        tabla.add_column(sa.Column("entrega", sa.String(10), nullable=False, server_default="persona"))
    with op.batch_alter_table("reportes") as tabla:
        tabla.drop_constraint("fk_reportes_conversacion", type_="foreignkey")
        tabla.drop_column("conversacion_id")
    for tabla in ("bloqueos", "mensajes", "ofertas", "conversaciones"):
        op.drop_table(tabla)
