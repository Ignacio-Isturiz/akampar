"""Roles: `es_admin` pasa a la columna `rol` («usuario» o «admin»). Los reportes se pueden resolver.

Los administradores actuales conservan su rol. `batch_alter_table` permite cambiar columnas en SQLite.
"""

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"

NOMBRES = {"fk": "fk_%(table_name)s_%(column_0_name)s", "uq": "uq_%(table_name)s_%(column_0_name)s"}


def upgrade() -> None:
    with op.batch_alter_table("usuarios") as tabla:
        tabla.add_column(sa.Column("rol", sa.String(10), nullable=False, server_default="usuario"))
    op.execute("UPDATE usuarios SET rol = 'admin' WHERE es_admin")
    with op.batch_alter_table("usuarios") as tabla:
        tabla.drop_column("es_admin")
        tabla.create_check_constraint("ck_usuarios_rol", "rol IN ('usuario', 'admin')")

    # En SQLite la tabla se recrea y sus restricciones sin nombre necesitan uno; en PostgreSQL es un ALTER.
    with op.batch_alter_table("reportes", naming_convention=NOMBRES) as tabla:
        tabla.add_column(sa.Column("resuelto_en", sa.DateTime(timezone=True)))
        tabla.add_column(sa.Column("resolucion", sa.String(20)))
        tabla.add_column(sa.Column("resuelto_por", sa.String(36)))
        tabla.create_foreign_key("fk_reportes_resuelto_por", "usuarios", ["resuelto_por"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    with op.batch_alter_table("reportes", naming_convention=NOMBRES) as tabla:
        tabla.drop_constraint("fk_reportes_resuelto_por", type_="foreignkey")
        for columna in ("resuelto_por", "resolucion", "resuelto_en"):
            tabla.drop_column(columna)
    with op.batch_alter_table("usuarios") as tabla:
        tabla.add_column(sa.Column("es_admin", sa.Boolean, nullable=False, server_default=sa.false()))
    op.execute("UPDATE usuarios SET es_admin = (rol = 'admin')")
    with op.batch_alter_table("usuarios") as tabla:
        tabla.drop_constraint("ck_usuarios_rol", type_="check")
        tabla.drop_column("rol")
