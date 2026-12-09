"""Motor de búsqueda: texto sin tildes, color, valores filtrables de la ficha y atributos «filtrables».

Rellena lo nuevo para las publicaciones que ya existen. En PostgreSQL añade un índice de trigramas
para que buscar por partes de palabra («bici» en «bicicleta») no recorra toda la tabla.
"""

import sqlalchemy as sa
from alembic import op

from app.core.texto import a_slug, plano

revision = "0010"
down_revision = "0009"

# Los que nacen como filtro; el panel puede marcar o desmarcar cualquiera.
FILTRABLES = ("marca", "talla-de-ropa", "numero-de-calzado")

PUBLICACIONES = sa.table(
    "publicaciones",
    *(sa.column(c) for c in ("id", "titulo", "descripcion", "busqueda", "titulo_normal")),
    sa.column("atributos", sa.JSON),
)
VALORES = sa.table("valores_publicacion", *(sa.column(c) for c in ("publicacion_id", "clave", "valor", "normal")))
ATRIBUTOS = sa.table("atributos", sa.column("clave"), sa.column("filtrable", sa.Boolean))


def _rellenar() -> None:
    conexion = op.get_bind()
    p = PUBLICACIONES.c
    consulta = sa.select(p.id, p.titulo, p.descripcion, p.atributos)
    for publicacion_id, titulo, descripcion, atributos in conexion.execute(consulta).all():
        ficha = " ".join((atributos or {}).values())
        conexion.execute(
            PUBLICACIONES.update()
            .where(PUBLICACIONES.c.id == publicacion_id)
            .values(busqueda=plano(f"{titulo} {ficha} {descripcion}"), titulo_normal=plano(f"{titulo} {ficha}")[:600])
        )
        filas = [
            {"publicacion_id": publicacion_id, "clave": a_slug(n)[:64], "valor": v[:80], "normal": plano(v)[:80]}
            for n, v in (atributos or {}).items()
            if plano(v)
        ]
        if filas:
            conexion.execute(VALORES.insert(), filas)


def upgrade() -> None:
    op.add_column("atributos", sa.Column("filtrable", sa.Boolean, nullable=False, server_default=sa.false()))
    op.add_column("publicaciones", sa.Column("color", sa.String(20)))
    op.add_column("publicaciones", sa.Column("busqueda", sa.Text, nullable=False, server_default=""))
    op.add_column("publicaciones", sa.Column("titulo_normal", sa.String(600), nullable=False, server_default=""))
    op.create_index("ix_publicaciones_color", "publicaciones", ["color"])
    op.create_table(
        "valores_publicacion",
        sa.Column(
            "publicacion_id",
            sa.String(36),
            sa.ForeignKey("publicaciones.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("clave", sa.String(64), primary_key=True),
        sa.Column("valor", sa.String(80), nullable=False),
        sa.Column("normal", sa.String(80), nullable=False),
    )
    op.create_index("ix_valores_publicacion_clave_normal", "valores_publicacion", ["clave", "normal"])
    op.execute(ATRIBUTOS.update().where(ATRIBUTOS.c.clave.in_(FILTRABLES)).values(filtrable=True))
    _rellenar()
    if op.get_bind().dialect.name == "postgresql":
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_publicaciones_busqueda_trgm"
            " ON publicaciones USING gin (busqueda gin_trgm_ops)"
        )


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_publicaciones_busqueda_trgm")
    op.drop_table("valores_publicacion")
    op.drop_index("ix_publicaciones_color", "publicaciones")
    with op.batch_alter_table("publicaciones") as tabla:
        for columna in ("titulo_normal", "busqueda", "color"):
            tabla.drop_column(columna)
    with op.batch_alter_table("atributos") as tabla:
        tabla.drop_column("filtrable")
