"""Entorno de Alembic: usa la misma base de datos que el API."""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine

from app.catalogo import modelos as catalogo  # noqa: F401  (registra las tablas)
from app.core.database import Base, url_base_de_datos
from app.identidad import modelos  # noqa: F401
from app.mensajeria import modelos as mensajeria  # noqa: F401
from app.notificaciones import modelos as notificaciones  # noqa: F401
from app.publicaciones import modelos as publicaciones  # noqa: F401
from app.ubicacion import modelos as ubicacion  # noqa: F401

if context.config.config_file_name:
    fileConfig(context.config.config_file_name, disable_existing_loggers=False)

with create_engine(url_base_de_datos()).connect() as conexion:
    context.configure(connection=conexion, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
